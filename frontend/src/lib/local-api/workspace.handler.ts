import {
  selectionFromProfile,
  validateSelection,
  type AcademicRegistry,
  type ProfileSelection,
} from '../../domain/academic/academic.rules.ts';
import {
  calculatePlan,
  emptyPlan,
  validatePlan,
  validatePreferences,
} from '../../domain/academic/semester-plan.rules.ts';
import {
  validateCurriculumSelection,
  type CurriculumSelectionInput,
} from '../../domain/curricula/curriculum.rules.ts';
import academicRegistryRaw from '../../static-data/academic-registry.json';
import { localDate } from '../../domain/learning-goals/goals.ts';
import { LocalDatabase } from '../../local-db/database.ts';
import { AcademicRepository } from '../../local-db/repositories/academic.repository.ts';
import { PreferencesRepository } from '../../local-db/repositories/preferences.repository.ts';
import { ProfileRepository } from '../../local-db/repositories/profile.repository.ts';
import type { LocalProfile } from '../../local-db/types.ts';
import { StaticCatalogService } from '../static-catalog.ts';
const registry = academicRegistryRaw as AcademicRegistry;
function profileView(profile: LocalProfile, today: string) {
  const selection =
    profile.academicSelection ??
    selectionFromProfile(
      {
        majorId: profile.curriculumId,
        admissionYear:
          Number(profile.academicCohort) || Number(today.slice(0, 4)),
        specializationId: profile.specializationId ?? '',
        programId: profile.curriculumVersionId ?? '',
      },
      registry,
      today,
    );
  return {
    profile: profile.academicSelection
      ? { ...selection, version: 2 }
      : profile.curriculumId
        ? profile
        : null,
    selection,
    revision: profile.updatedAt,
    needsReconciliation: !!profile.curriculumId && !profile.academicSelection,
    verified: false,
  };
}
function planView(
  academic: Awaited<ReturnType<typeof AcademicRepository.getAcademicPlan>>,
) {
  return validatePlan({
    version: 1,
    semesterCount: academic.semesterCount ?? emptyPlan().semesterCount,
    target: academic.target ?? null,
    teaching: academic.teaching,
    attempts: academic.attempts,
  });
}
export async function handleWorkspace(request: LocalRequest): Promise<unknown> {
  const { pathname, method, body } = request;
  if (pathname === '/users/me' && method === 'PATCH')
    return ProfileRepository.updateProfile(
      body as { displayName?: string; timezone?: string },
    );
  if (pathname === '/users/me/workspace') {
    const [preferences, academic] = await Promise.all([
      PreferencesRepository.getPreferences(),
      AcademicRepository.getAcademicPlan(),
    ]);
    const plan = planView(academic);
    return {
      revision: academic.revision ?? 0,
      plan,
      preferences,
      calculation: calculatePlan(plan),
    };
  }
  if (pathname === '/users/me/workspace/plan' && method === 'PUT') {
    const data = body as { plan: unknown; revision?: number };
    const plan = validatePlan(data.plan);
    const saved = await AcademicRepository.saveAcademicPlan(
      plan,
      data.revision,
    );
    return {
      revision: saved.revision,
      plan,
      preferences: await PreferencesRepository.getPreferences(),
      calculation: calculatePlan(plan),
    };
  }
  if (pathname === '/academic/teaching-plan')
    throw new Error(
      'Tự tạo kế hoạch theo ngành đã ngừng sử dụng. Các môn đã lưu vẫn được giữ nguyên.',
    );
  if (pathname === '/academic/course-catalog')
    return (await import('../manual-course-catalog.ts')).getAcademicCatalog();
  if (pathname === '/users/me/workspace/preferences' && method === 'PUT') {
    const preferences = validatePreferences(
      (body as { preferences: unknown }).preferences,
    );
    await PreferencesRepository.updatePreferences(preferences);
    const academic = await AcademicRepository.getAcademicPlan(),
      plan = planView(academic);
    return {
      revision: academic.revision ?? 0,
      preferences,
      plan,
      calculation: calculatePlan(plan),
    };
  }
  if (pathname === '/users/me/personal-data' && method === 'DELETE') {
    await LocalDatabase.clearAll();
    return { ok: true };
  }
  if (pathname === '/academic/options') {
    const today = localDate(
      new Date(),
      (await ProfileRepository.getProfile()).timezone,
    );
    return {
      ...registry,
      today,
      timezone: 'Asia/Ho_Chi_Minh',
      admissionYears: Array.from(
        { length: Number(today.slice(0, 4)) - 2020 },
        (_, i) => 2021 + i,
      ),
    };
  }
  if (pathname === '/academic/profile') {
    const profile = await ProfileRepository.getProfile(),
      today = localDate(new Date(), profile.timezone);
    if (method === 'GET') return profileView(profile, today);
    if (method === 'PUT') {
      const data = body as ProfileSelection & { revision?: string };
      if (data.revision && data.revision !== profile.updatedAt)
        throw new Error('Hồ sơ đã thay đổi; tải lại trước khi lưu.');
      const program = validateSelection(
        data,
        registry,
        today,
        profile.academicSelection,
      );
      const selection: ProfileSelection = {
        universityId: data.universityId,
        majorId: data.majorId,
        admissionYear: data.admissionYear,
        trainingModeId: data.trainingModeId,
        specializationId: data.specializationId,
        programId: program?.id ?? '',
        currentSemesterId: data.currentSemesterId,
      };
      const saved = await ProfileRepository.updateProfile(
        {
          academicSelection: selection,
          curriculumId: selection.majorId,
          curriculumVersionId: selection.programId || null,
          academicCohort: String(selection.admissionYear),
          specializationId: selection.specializationId || null,
        },
        data.revision,
      );
      return profileView(saved, today);
    }
    if (method === 'DELETE')
      return profileView(
        await ProfileRepository.updateProfile({
          academicSelection: undefined,
          curriculumId: null,
          curriculumVersionId: null,
          academicCohort: null,
          specializationId: null,
        }),
        today,
      );
  }
  if (pathname === '/academic/records') {
    const plan = await AcademicRepository.getAcademicPlan();
    // Semester attempts are already counted in this plan. Never reinterpret them
    // as legacy server rows: that offers a second import of the same grades.
    return plan.legacyRecords ?? [];
  }
  if (pathname === '/academic/curriculum')
    return {
      program: null,
      courses: await (
        await import('../manual-course-catalog.ts')
      ).getAcademicCatalog(),
      state: 'manual',
    };
  if (pathname === '/academic/curriculum-selection') {
    if (method === 'GET') {
      const p = await ProfileRepository.getProfile();
      const raw = p.referenceSelection
        ? await StaticCatalogService.getRawCurriculum(
            p.referenceSelection.curriculumId,
          )
        : null;
      return {
        revision: p.referenceRevision ?? 0,
        selection: p.referenceSelection ?? null,
        assessment:
          raw && p.referenceSelection
            ? validateCurriculumSelection(raw, p.referenceSelection)
            : null,
      };
    }
    if (method === 'PUT') {
      const data = body as CurriculumSelectionInput & { revision: number };
      const raw = await StaticCatalogService.getRawCurriculum(data.versionId);
      if (!raw) throw new Error('Chương trình tham khảo không tồn tại.');
      const input: CurriculumSelectionInput = {
        versionId: data.versionId,
        specializationId: data.specializationId,
        pathwayId: data.pathwayId,
        seminarCourseCodes: data.seminarCourseCodes,
        allocations: data.allocations,
      };
      const assessment = validateCurriculumSelection(raw, input);
      const selection = { ...input, curriculumId: raw.curriculum_id };
      const defaultProfile = await ProfileRepository.getProfile();
      return LocalDatabase.transaction(['profile'], 'readwrite', async (tx) => {
        const p =
          (await tx.get<LocalProfile>('profile', 'current')) ?? defaultProfile;
        if ((p.referenceRevision ?? 0) !== data.revision)
          throw new Error(
            'Lựa chọn chương trình đã thay đổi ở tab khác. Tải lại trước khi lưu.',
          );
        const revision = (p.referenceRevision ?? 0) + 1;
        await tx.put('profile', {
          ...p,
          referenceSelection: selection,
          referenceRevision: revision,
          updatedAt: new Date().toISOString(),
        });
        return { revision, selection, assessment };
      });
    }
  }
  return NOT_HANDLED;
}

import { NOT_HANDLED, type LocalRequest } from './request.ts';
