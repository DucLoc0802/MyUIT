import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogService } from '../course-catalog/catalog.service';
import { todayIn } from '../common/dates';
import {
  AcademicRegistry,
  ProfileSelection,
  curriculumIdentity,
  matchingPrograms,
  profileObject,
  selectionFromProfile,
  validateSelection,
} from './academic.rules';

const canonical = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, item]) => [key, canonical(item)]),
        )
      : value;
export const profileRevision = (value: unknown) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(value ?? null)))
    .digest('hex');
const withoutSource = <T extends { sourceReference: string }>(value: T) => {
  const { sourceReference, ...rest } = value;
  void sourceReference;
  return rest;
};
@Injectable()
export class AcademicProfileService {
  private readonly registry: AcademicRegistry;
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
  ) {
    this.registry = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../../data/academic-registry.json'),
        'utf8',
      ),
    ) as AcademicRegistry;
    // This operator-owned registry is checked against stable identities before use.
    const r = this.registry;
    if (
      r.version !== 1 ||
      r.university.id !== 'uit' ||
      !Array.isArray(r.majors) ||
      !Array.isArray(r.programs) ||
      !Array.isArray(r.specializations) ||
      r.majors.some(
        (m) => !m.id || !m.name || !Array.isArray(m.verifiedCohorts),
      ) ||
      new Set(r.majors.map((m) => m.id)).size !== r.majors.length ||
      new Set(r.programs.map((p) => p.id)).size !== r.programs.length ||
      r.specializations.some(
        (s) => !r.majors.some((m) => m.id === s.majorId),
      ) ||
      r.programs.some(
        (p) =>
          p.universityId !== 'uit' ||
          p.trainingModeId !== 'regular' ||
          !r.majors.some((m) => m.id === p.majorId) ||
          !Number.isInteger(p.admissionYear) ||
          (p.specializationId &&
            !r.specializations.some(
              (s) =>
                s.id === p.specializationId &&
                s.majorId === p.majorId &&
                s.admissionYears.includes(p.admissionYear),
            )),
      )
    )
      throw new Error('Invalid academic registry');
  }
  private availableRegistry() {
    let ids: string[];
    try {
      ids = this.catalog.options(null).programs.map((p) => p.id);
    } catch {
      ids = [];
    }
    return {
      ...this.registry,
      programs: this.registry.programs.filter((p) => ids.includes(p.id)),
    };
  }
  options() {
    const r = this.availableRegistry(),
      today = todayIn('Asia/Ho_Chi_Minh');
    return {
      ...r,
      majors: r.majors.map(withoutSource),
      specializations: r.specializations.map(withoutSource),
      programs: r.programs.map(withoutSource),
      today,
      timezone: 'Asia/Ho_Chi_Minh',
      admissionYears: Array.from(
        { length: Math.max(0, Number(today.slice(0, 4)) - 2020) },
        (_, i) => i + 2021,
      ),
    };
  }
  profile(value: unknown) {
    const today = todayIn('Asia/Ho_Chi_Minh');
    const selection = selectionFromProfile(value, this.registry, today);
    return {
      profile: value,
      selection,
      revision: profileRevision(value),
      needsReconciliation: !!value && profileObject(value).version !== 2,
      verified: false,
    };
  }
  curriculum(value: unknown) {
    const p = profileObject(value);
    if (p.version !== 2)
      return {
        program: null,
        courses: [],
        state: value ? 'legacy-profile' : 'missing-profile',
      };
    const selection = selectionFromProfile(
      value,
      this.registry,
      todayIn('Asia/Ho_Chi_Minh'),
    );
    const matches = matchingPrograms(this.availableRegistry(), selection);
    const program = matches.find((v) => v.id === p.programId);
    if (!program) return { program: null, courses: [], state: 'unavailable' };
    const publicProgram = withoutSource(program);
    return {
      program: publicProgram,
      courses: this.catalog.curriculum(program.id),
      state: program.specializationId ? 'available' : 'common-only',
    };
  }
  async save(
    ownerId: string,
    dto: ProfileSelection & {
      revision: string;
      confirmCurriculumChange?: boolean;
    },
  ) {
    const today = todayIn('Asia/Ho_Chi_Minh');
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const user = await tx.user.findUniqueOrThrow({
            where: { id: ownerId },
          });
          if (profileRevision(user.academicProfile) !== dto.revision)
            throw new ConflictException(
              'Hồ sơ vừa thay đổi. Tải lại và đối chiếu trước khi lưu.',
            );
          let program: ReturnType<typeof validateSelection>;
          try {
            program = validateSelection(
              dto,
              this.availableRegistry(),
              today,
              user.academicProfile,
            );
          } catch (error) {
            throw new UnprocessableEntityException(
              error instanceof Error ? error.message : 'Hồ sơ không hợp lệ.',
            );
          }
          const selection: ProfileSelection = {
            universityId: dto.universityId,
            majorId: dto.majorId,
            admissionYear: dto.admissionYear,
            trainingModeId: dto.trainingModeId,
            specializationId: dto.specializationId,
            programId: dto.programId,
            currentSemesterId: dto.currentSemesterId,
          };
          const stored = { ...selection, programId: program?.id ?? '' };
          const old = profileObject(user.academicProfile);
          if (
            user.academicProfile &&
            curriculumIdentity(old) !== curriculumIdentity(stored) &&
            !dto.confirmCurriculumChange &&
            (await tx.studentCourseRecord.count({ where: { ownerId } })) > 0
          )
            throw new ConflictException(
              'Đổi hồ sơ có thể thay đổi chương trình đang xem. Kết quả đã nhập được giữ nguyên; cần xác nhận trước khi lưu.',
            );
          const major = this.registry.majors.find((m) => m.id === dto.majorId)!;
          const payload = {
            ...stored,
            version: 2,
            university: this.registry.university.name,
            major: major.name,
            curriculumVersion: program?.curriculumVersion ?? '',
            ...(old.legacyProfile
              ? { legacyProfile: old.legacyProfile }
              : old.version !== 2 && user.academicProfile
                ? { legacyProfile: user.academicProfile }
                : {}),
          };
          await tx.user.update({
            where: { id: ownerId },
            data: { academicProfile: payload as Prisma.InputJsonValue },
          });
          return this.profile(payload);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      )
        throw new ConflictException(
          'Dữ liệu vừa thay đổi. Vui lòng tải lại hồ sơ trước khi lưu.',
        );
      throw error;
    }
  }
}
