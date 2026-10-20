import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
  Injectable,
  ConflictException,
  UnprocessableEntityException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiProperty,
  ApiTags,
  ApiOkResponse,
  ApiQuery,
  ApiNoContentResponse,
} from '@nestjs/swagger';
import {
  IsInt,
  IsObject,
  IsString,
  Min,
  Max,
  Equals,
  Length,
} from 'class-validator';
import { Prisma } from '@prisma/client';
import { Response } from 'express';
import { DateTime } from 'luxon';
import { AuthModule } from '../auth/auth.controller';
import { verifyPassword } from '../auth/password';
import { AuthRequest, SessionGuard } from '../common/http';
import { PrismaService } from '../prisma/prisma.service';
import {
  calculatePlan,
  defaultPreferences,
  emptyPlan,
  validatePlan,
  validatePreferences,
  SemesterPlan,
} from './semester-plan.rules';
import { iso, stats, todayIn } from '../common/dates';
import { workspaceSchema } from './personal-workspace.schema';

class SemesterPlanUpdateDto {
  @ApiProperty() @IsInt() @Min(0) @Max(2147483646) revision!: number;
  @ApiProperty({ allOf: [workspaceSchema.properties!.plan!] })
  @IsObject()
  plan!: Record<string, unknown>;
}
class PreferencesDto {
  @ApiProperty() @IsInt() @Min(0) @Max(2147483646) revision!: number;
  @ApiProperty({ allOf: [workspaceSchema.properties!.preferences!] })
  @IsObject()
  preferences!: Record<string, unknown>;
}
class DeleteDataDto {
  @ApiProperty() @Equals('XÓA DỮ LIỆU') confirmation!: string;
  @ApiProperty({ writeOnly: true })
  @IsString()
  @Length(1, 128)
  password!: string;
}
@Injectable()
export class PersonalWorkspaceService {
  constructor(private readonly prisma: PrismaService) {}
  async read(ownerId: string) {
    const row = await this.prisma.personalWorkspace.findUnique({
      where: { ownerId },
    });
    const plan = row ? validatePlan(row.plan) : emptyPlan();
    return {
      revision: row?.revision ?? 0,
      plan,
      preferences: row
        ? validatePreferences(row.preferences)
        : defaultPreferences(),
      calculation: calculatePlan(plan),
    };
  }
  async write(
    ownerId: string,
    revision: number,
    field: 'plan' | 'preferences',
    value: unknown,
  ) {
    let validated;
    try {
      validated =
        field === 'plan' ? validatePlan(value) : validatePreferences(value);
    } catch (e) {
      throw new UnprocessableEntityException(
        e instanceof Error ? e.message : 'Dữ liệu không hợp lệ.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "User" WHERE "id"=${ownerId}::uuid FOR UPDATE`,
      );
      const row = await tx.personalWorkspace.findUnique({ where: { ownerId } });
      if ((row?.revision ?? 0) !== revision)
        throw new ConflictException(
          'Dữ liệu đã thay đổi ở phiên khác. Tải lại trước khi lưu.',
        );
      const data = { [field]: validated as unknown as Prisma.InputJsonValue };
      if (row)
        await tx.personalWorkspace.update({
          where: { ownerId },
          data: { ...data, revision: { increment: 1 } },
        });
      else
        await tx.personalWorkspace.create({
          data: {
            ownerId,
            plan: emptyPlan() as unknown as Prisma.InputJsonValue,
            preferences:
              defaultPreferences() as unknown as Prisma.InputJsonValue,
            ...data,
            revision: 1,
          },
        });
    });
    return this.read(ownerId);
  }
}
export const csv = (rows: unknown[][]) =>
  '\ufeff' +
  rows
    .map((row) =>
      row
        .map((value) => {
          let s = String(value ?? '');
          // Quoting alone does not stop spreadsheet formula injection.
          if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replace(/"/g, '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
const md = (value: unknown) =>
  String(value ?? '').replace(/[\\`*_{}\[\]<>#|]/g, '\\$&');
const academicCsv = (plan: SemesterPlan) =>
  csv([
    [
      'Học kỳ',
      'Mã môn',
      'Tên môn',
      'Tín chỉ',
      'LT',
      'TH',
      'Điểm thực tế tự nhập',
      'Điểm dự kiến',
      'Loại',
      'Kết quả điều kiện',
      'Lần học',
      'Mã gốc',
    ],
    ...plan.attempts.map((a) => [
      a.semester,
      a.courseCode,
      a.courseName,
      a.credits,
      a.lectureCredits,
      a.practiceCredits,
      a.actual,
      a.expected,
      a.kind,
      a.result,
      a.attemptType,
      a.catalogCode,
    ]),
  ]);
@ApiTags('Personal workspace')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('users/me')
export class PersonalWorkspaceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspace: PersonalWorkspaceService,
  ) {}
  @Get('workspace') @ApiOkResponse({ schema: workspaceSchema }) read(
    @Req() r: AuthRequest,
  ) {
    return this.workspace.read(r.user.id);
  }
  @Put('workspace/plan') @ApiOkResponse({ schema: workspaceSchema }) plan(
    @Req() r: AuthRequest,
    @Body() dto: SemesterPlanUpdateDto,
  ) {
    return this.workspace.write(r.user.id, dto.revision, 'plan', dto.plan);
  }
  @Put('workspace/preferences')
  @ApiOkResponse({ schema: workspaceSchema })
  preferences(@Req() r: AuthRequest, @Body() dto: PreferencesDto) {
    return this.workspace.write(
      r.user.id,
      dto.revision,
      'preferences',
      dto.preferences,
    );
  }

  @Get('export')
  @ApiQuery({
    name: 'scope',
    enum: ['all', 'goals', 'academic'],
    required: false,
  })
  @ApiQuery({ name: 'format', enum: ['json', 'csv', 'md'], required: false })
  @ApiQuery({
    name: 'private',
    enum: ['true', 'false'],
    required: false,
    description:
      'Omit account identifiers from scoped reports. Full backup retains identifiers. User-authored free text is preserved.',
  })
  @ApiOkResponse({
    description:
      'Attachment: JSON backup/scoped report, CSV attempt/journal table, or Markdown analysis. Full backup supports JSON only.',
    content: {
      'application/json': {
        schema: { type: 'object', additionalProperties: true },
      },
      'text/csv': { schema: { type: 'string' } },
      'text/markdown': { schema: { type: 'string' } },
    },
  })
  async export(
    @Req() r: AuthRequest,
    @Query('scope') scope = 'all',
    @Query('format') format = 'json',
    @Query('private') privacy = 'true',
    @Res() res: Response,
  ) {
    if (
      !['all', 'goals', 'academic'].includes(scope) ||
      !['json', 'csv', 'md'].includes(format) ||
      !['true', 'false'].includes(privacy) ||
      (scope === 'all' && format !== 'json')
    )
      throw new UnprocessableEntityException(
        'Phạm vi hoặc định dạng xuất không hợp lệ.',
      );
    const snapshot = await this.prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUniqueOrThrow({
          where: { id: r.user.id },
          select: {
            id: true,
            email: true,
            displayName: true,
            timezone: true,
            academicProfile: true,
          },
        });
        const goals = await tx.learningGoal.findMany({
          where: { ownerId: r.user.id },
          include: { entries: { orderBy: { date: 'asc' } } },
          orderBy: { createdAt: 'asc' },
        });
        const records = await tx.studentCourseRecord.findMany({
          where: { ownerId: r.user.id },
          orderBy: [{ semester: 'asc' }, { courseCode: 'asc' }],
        });
        const stored = await tx.personalWorkspace.findUnique({
          where: { ownerId: r.user.id },
        });
        const curriculumSelection =
          await tx.studentCurriculumSelection.findUnique({
            where: { ownerId: r.user.id },
          });
        const events =
          scope === 'all'
            ? await tx.calendarEvent.findMany({
                where: { ownerId: r.user.id },
                include: {
                  exceptions: true,
                  importedBinding: { include: { confirmations: true } },
                },
              })
            : [];
        const registrations =
          scope === 'all'
            ? await tx.registrationPlan.findMany({
                where: { ownerId: r.user.id },
                include: {
                  confirmationGroups: { include: { calendarBindings: true } },
                },
              })
            : [];
        const timetableImports =
          scope === 'all'
            ? await tx.timetableImport.findMany({
                where: { ownerId: r.user.id },
              })
            : [];
        return {
          user,
          goals,
          records,
          stored,
          curriculumSelection,
          events,
          registrations,
          timetableImports,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const plan = snapshot.stored
      ? validatePlan(snapshot.stored.plan)
      : emptyPlan();
    const calculation = calculatePlan(plan);
    const context = {
      exportedAt: new Date().toISOString(),
      timezone: snapshot.user.timezone,
      asOfDate: todayIn(snapshot.user.timezone),
      rules: 'owner-v1-2026-10-19',
      limitations: [
        'Điểm thực tế do người dùng tự báo cáo; điểm dự kiến là giả định.',
        'Mô phỏng theo quy tắc trong yêu cầu; chưa xác minh quy chế UIT hiện hành.',
        'Điểm thô cũ được giữ riêng, không tự đưa vào phép tính.',
        'Ẩn định danh không tự xóa thông tin cá nhân do bạn viết trong ghi chú hoặc tên môn.',
      ],
    };
    const rawProfile = snapshot.user.academicProfile;
    const profile =
      privacy === 'true' &&
      rawProfile &&
      typeof rawProfile === 'object' &&
      !Array.isArray(rawProfile)
        ? Object.fromEntries(
            Object.entries(rawProfile).filter(([key]) =>
              [
                'version',
                'universityId',
                'majorId',
                'admissionYear',
                'trainingModeId',
                'specializationId',
                'programId',
                'currentSemesterId',
                'curriculumVersion',
              ].includes(key),
            ),
          )
        : rawProfile;
    const goals = snapshot.goals.map((g) => ({
      title: g.title,
      description: g.description,
      startDate: iso(g.startDate),
      endDate: iso(g.endDate),
      status: g.status,
      completedAt: g.completedAt,
      reminder: g.reminder,
      color: g.color,
      entries: g.entries.map((e) => ({
        date: iso(e.date),
        checkedIn: e.checkedIn,
        note: e.note,
        rating: e.rating,
      })),
      statistics: stats(
        g.entries,
        g.startDate,
        g.endDate,
        g.completedAt
          ? DateTime.fromJSDate(g.completedAt)
              .setZone(snapshot.user.timezone)
              .toISODate()!
          : context.asOfDate,
      ),
    }));
    const legacyRecords = snapshot.records.map(
      ({ courseCode, courseName, credits, grade, semester }) => ({
        courseCode,
        courseName,
        credits,
        grade,
        semester,
      }),
    );
    let report: string;
    if (format === 'csv')
      report =
        scope === 'academic'
          ? academicCsv(plan)
          : csv([
              [
                'Mục tiêu',
                'Mô tả',
                'Bắt đầu',
                'Kết thúc',
                'Trạng thái',
                'Hoàn thành lúc',
                'Ngày',
                'Điểm danh',
                'Nhật ký',
                'Tự đánh giá',
              ],
              ...goals.flatMap((g) =>
                (g.entries.length
                  ? g.entries
                  : [{ date: '', checkedIn: null, note: '', rating: null }]
                ).map((e) => [
                  g.title,
                  g.description,
                  g.startDate,
                  g.endDate,
                  g.status,
                  g.completedAt,
                  e.date,
                  e.checkedIn,
                  e.note,
                  e.rating,
                ]),
              ),
            ]);
    else if (format === 'md') {
      const intro = `# Báo cáo MyUIT\n\nXuất lúc ${context.exportedAt}; múi giờ ${context.timezone}.\n\n${context.limitations.map((x) => '- ' + x).join('\n')}\n\n`;
      const person =
        privacy === 'false'
          ? `Người dùng: ${md(snapshot.user.displayName)} (${md(snapshot.user.email)})\n\n`
          : '';
      report =
        intro +
        person +
        (scope === 'goals'
          ? goals
              .map(
                (g) =>
                  `## ${md(g.title)}\n\n${md(g.description)}\n\n${g.startDate} – ${g.endDate}; ${g.status}; hoàn thành: ${g.completedAt?.toISOString() ?? 'Chưa ghi nhận'}.\n\nNgày học: ${g.statistics.totalStudyDays}; chuỗi: ${g.statistics.currentStreak}; tính đến ${g.statistics.asOfDate}.\n\n${g.entries.map((e) => `### ${e.date}\n\nĐiểm danh: ${e.checkedIn ? 'Có' : 'Không'}; tự đánh giá: ${e.rating ?? 'Chưa nhập'}.\n\n${md(e.note)}\n`).join('\n')}`,
              )
              .join('\n')
          : `## Hồ sơ học tập\n\n\`\`\`json\n${JSON.stringify(profile, null, 2)}\n\`\`\`\n\n## Quy tắc\n\nĐTBHK gồm điểm số chưa đạt. ĐTBC lấy điểm cao nhất mỗi môn, gồm điểm chưa đạt. ĐTBCTL chỉ lấy môn đạt từ 5,0, tín chỉ mỗi môn một lần. Môn điều kiện không tính điểm. Điểm thực tế thay điểm dự kiến của cùng lần học. Kết quả hè nhập vào kỳ 2.\n\n## Kết quả tính\n\n\`\`\`json\n${JSON.stringify(calculation, null, 2)}\n\`\`\`\n\n## Các lần học (CSV)\n\n\`\`\`csv\n${academicCsv(plan)}\n\`\`\`\n\n## Bản ghi điểm thô được bảo toàn, chưa tính\n\n\`\`\`json\n${JSON.stringify(legacyRecords, null, 2)}\n\`\`\`\n`);
    } else
      report = JSON.stringify(
        {
          version: 1,
          context,
          ...(privacy === 'false' || scope === 'all'
            ? { account: snapshot.user }
            : {}),
          ...(scope !== 'goals'
            ? {
                academicProfile: profile,
                plan,
                calculation,
                legacyRecords,
                curriculumSelection: snapshot.curriculumSelection
                  ? {
                      versionId: snapshot.curriculumSelection.versionId,
                      specializationId:
                        snapshot.curriculumSelection.specializationId,
                      pathwayId: snapshot.curriculumSelection.pathwayId,
                      seminarCourseCodes:
                        snapshot.curriculumSelection.seminarCourseCodes,
                      allocations: snapshot.curriculumSelection.allocations,
                    }
                  : null,
              }
            : {}),
          ...(scope !== 'academic' ? { goals } : {}),
          ...(scope === 'all'
            ? {
                preferences:
                  snapshot.stored?.preferences ?? defaultPreferences(),
                calendar: snapshot.events,
                registrationPlans: snapshot.registrations,
                timetableImports: snapshot.timetableImports,
                files: { 'academic.csv': academicCsv(plan) },
              }
            : {}),
        },
        null,
        2,
      );
    res.setHeader(
      'Content-Type',
      format === 'json'
        ? 'application/json; charset=utf-8'
        : format === 'csv'
          ? 'text/csv; charset=utf-8'
          : 'text/markdown; charset=utf-8',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="myuit-${scope}.${format}"`,
    );
    res.send(report);
  }
  @Delete('personal-data')
  @HttpCode(204)
  @ApiNoContentResponse({
    description:
      'Personal data removed transactionally; account/session/shared catalog preserved. An empty revision tombstone blocks stale plan writes.',
  })
  async remove(@Req() r: AuthRequest, @Body() dto: DeleteDataDto) {
    if (!(await verifyPassword(dto.password, r.user.passwordHash)).valid)
      throw new ForbiddenException('Mật khẩu xác nhận không đúng.');
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "User" WHERE "id"=${r.user.id}::uuid FOR UPDATE`,
      );
      await tx.registrationPlan.deleteMany({ where: { ownerId: r.user.id } });
      await tx.calendarEvent.deleteMany({ where: { ownerId: r.user.id } });
      await tx.timetableImport.deleteMany({ where: { ownerId: r.user.id } });
      await tx.learningGoal.deleteMany({ where: { ownerId: r.user.id } });
      await tx.studentCourseRecord.deleteMany({
        where: { ownerId: r.user.id },
      });
      await tx.studentCurriculumSelection.upsert({
        where: { ownerId: r.user.id },
        create: { ownerId: r.user.id, revision: 1 },
        update: {
          versionId: null,
          specializationId: '',
          pathwayId: '',
          seminarCourseCodes: [],
          allocations: [],
          revision: { increment: 1 },
        },
      });
      // Retain only a monotonic empty revision tombstone: a stale tab cannot resurrect deleted data.
      await tx.personalWorkspace.upsert({
        where: { ownerId: r.user.id },
        create: {
          ownerId: r.user.id,
          plan: emptyPlan() as unknown as Prisma.InputJsonValue,
          preferences: defaultPreferences() as unknown as Prisma.InputJsonValue,
          revision: 1,
        },
        update: {
          plan: emptyPlan() as unknown as Prisma.InputJsonValue,
          preferences: defaultPreferences() as unknown as Prisma.InputJsonValue,
          revision: { increment: 1 },
        },
      });
      await tx.user.update({
        where: { id: r.user.id },
        data: { academicProfile: Prisma.DbNull },
      });
    });
  }
}
@Module({
  imports: [AuthModule],
  controllers: [PersonalWorkspaceController],
  providers: [PersonalWorkspaceService],
})
export class PersonalWorkspaceModule {}
