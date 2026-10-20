import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Query,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsString,
  IsUUID,
  Equals,
  Length,
  IsOptional,
  IsIn,
} from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from '../auth/auth.controller';
import { AuthRequest, SessionGuard } from '../common/http';
import { expand, overlaps } from '../calendar/calendar.rules';
import { iso, range } from '../common/dates';
import { ImportController } from '../timetable/timetable.controller';
import { SelectTimetableDto } from '../timetable/timetable.controller';
import { TimetableService } from '../timetable/timetable.service';
import { Prisma } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  RegistrationLifecycleModule,
  RegistrationLifecycleService,
  lockRegistrationOwner,
} from './lifecycle.service';
export class ConfirmationImpactDto {
  @ApiProperty({ required: false, enum: ['revoke', 'delete'] })
  @IsOptional()
  @IsIn(['revoke', 'delete'])
  scope?: 'revoke' | 'delete';
  @ApiProperty({ required: false, format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  groupId?: string;
}
export class ConfirmationChangeDto {
  @ApiProperty({ required: false, format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  groupId?: string;
  @ApiProperty({ required: false, enum: ['keep', 'remove'] })
  @IsOptional()
  @IsIn(['keep', 'remove'])
  calendarAction?: 'keep' | 'remove';
  @ApiProperty({ required: false, enum: [true] })
  @IsOptional()
  @Equals(true)
  acknowledged?: boolean;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(64, 64)
  expectedRevision?: string;
}
export class ImportedPlanDto extends SelectTimetableDto {
  @ApiProperty()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  title!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') importId!: string;
}
export class RegisteredSectionsDto extends SelectTimetableDto {
  @ApiProperty({ enum: [true] }) @Equals(true) attested!: boolean;
}
interface ImportedSnapshot {
  kind: 'imported';
  importId: string;
  code: string;
  title: string;
  registered: boolean;
  parentClassCode?: string | null;
  component?: string;
}
function importedSections(
  sections: Prisma.JsonValue,
): ImportedSnapshot[] | null {
  if (!Array.isArray(sections) || !sections.length) return null;
  if (
    !sections.every(
      (s) =>
        s &&
        typeof s === 'object' &&
        !Array.isArray(s) &&
        s.kind === 'imported' &&
        typeof s.importId === 'string' &&
        typeof s.code === 'string' &&
        typeof s.title === 'string' &&
        typeof s.registered === 'boolean',
    )
  )
    return null;
  return sections as unknown as ImportedSnapshot[];
}
export class PlanDto {
  @ApiProperty() @IsString() @Length(1, 120) title!: string;
  @ApiProperty({
    type: [String],
    description:
      'Owned class event or series IDs; imported occurrences are individual events',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  // Week-scoped events have stable retry IDs; ownership validation remains mandatory.
  @IsUUID('all', { each: true })
  eventIds!: string[];
}
export class ConfirmPlanDto {
  @ApiProperty({
    description:
      'User manually attests registration in the official system; never independently verified',
  })
  @IsBoolean()
  confirmed!: boolean;
}
@ApiTags('Registration plans')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('registration-plans')
export class PlansController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timetables: TimetableService,
    private readonly lifecycle: RegistrationLifecycleService,
  ) {}
  private async preview(
    ownerId: string,
    eventIds: string[],
    db: Prisma.TransactionClient = this.prisma,
  ) {
    if (!eventIds.length)
      throw new UnprocessableEntityException('Phương án không còn lớp hợp lệ.');
    const events = await db.calendarEvent.findMany({
      where: { ownerId, id: { in: eventIds }, category: 'class' },
      include: { exceptions: true },
    });
    if (events.length !== eventIds.length)
      throw new UnprocessableEntityException(
        'Chỉ chọn lớp học trong lịch thuộc tài khoản của bạn.',
      );
    const from = events.map((e) => iso(e.date)).sort()[0]!;
    const to = events
      .map((e) => iso(e.recurrenceEnd ?? e.date))
      .sort()
      .at(-1)!;
    range(from, to);
    const occurrences = events.flatMap((e) => expand(e, from, to));
    const conflicts = occurrences.flatMap((a, i) =>
      occurrences
        .slice(i + 1)
        .filter((b) => overlaps(a, b))
        .map((b) => ({ first: a.id, second: b.id, date: a.date })),
    );
    const sectionValidation = await this.timetables.calendarValidation(
      ownerId,
      eventIds,
      db,
    );
    return {
      occurrences,
      conflicts,
      valid: conflicts.length === 0 && sectionValidation.valid,
      sectionValidation,
      sections: events.map((e) => ({
        id: e.id,
        title: e.title,
        date: iso(e.date),
        start: e.start,
        end: e.end,
        weekdays: e.weekdays,
        recurrenceEnd: e.recurrenceEnd ? iso(e.recurrenceEnd) : null,
        timezone: e.timezone,
        location: e.location,
      })),
    };
  }
  @Get() async list(@Req() r: AuthRequest) {
    const plans = await this.prisma.registrationPlan.findMany({
      where: { ownerId: r.user.id },
    });
    return Promise.all(
      plans.map(async (p) => {
        const confirmationSummary = await this.lifecycle.summary(
          r.user.id,
          p.id,
        );
        const sections = p.sections;
        const imported = importedSections(sections);
        if (imported) {
          const result = await this.timetables.selection(
            r.user.id,
            imported[0]!.importId,
            imported.map((s) => s.code),
          );
          return {
            ...p,
            confirmationSummary,
            source: 'imported',
            importId: imported[0]!.importId,
            registeredCodes: imported
              .filter((s) => s.registered)
              .map((s) => s.code),
            validation: {
              valid:
                result.conflicts.length === 0 && result.sectionValidation.valid,
              sectionValidation: result.sectionValidation,
              conflicts: result.conflicts,
              unresolved: result.unresolved,
              conflictCheckComplete: result.unresolved.length === 0,
            },
            attestation: 'user_reported',
          };
        }
        const ids = Array.isArray(sections)
          ? sections.flatMap((s) =>
              s &&
              typeof s === 'object' &&
              !Array.isArray(s) &&
              typeof s.id === 'string'
                ? [s.id]
                : [],
            )
          : [];
        try {
          return {
            ...p,
            confirmationSummary,
            validation: await this.preview(r.user.id, ids),
            attestation: 'user_reported',
          };
        } catch (error) {
          if (!(error instanceof UnprocessableEntityException)) throw error;
          return {
            ...p,
            confirmationSummary,
            validation: {
              valid: false,
              conflicts: [],
              reason: 'Một hoặc nhiều lớp đã thay đổi hoặc bị xóa.',
            },
            attestation: 'user_reported',
          };
        }
      }),
    );
  }
  @Post('imported') async createImported(
    @Req() req: AuthRequest,
    @Body() dto: ImportedPlanDto,
  ) {
    const result = await this.timetables.selection(
      req.user.id,
      dto.importId,
      dto.codes,
    );
    return {
      ...(await this.prisma.registrationPlan.create({
        data: {
          ownerId: req.user.id,
          title: dto.title.trim(),
          sections: result.selected.map((s) => ({
            kind: 'imported',
            importId: dto.importId,
            code: s.code,
            parentClassCode: s.parentClassCode,
            component: s.component,
            title: `${s.code} · ${s.name}`,
            registered: false,
          })),
        },
      })),
      validation: {
        valid: result.sectionValidation.valid && !result.conflicts.length,
        sectionValidation: result.sectionValidation,
        conflicts: result.conflicts,
      },
    };
  }
  @Patch('imported/:id') async updateImported(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ImportedPlanDto,
  ) {
    const result = await this.timetables.selection(
      req.user.id,
      dto.importId,
      dto.codes,
    );
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, req.user.id);
      await tx.$queryRaw`SELECT "id" FROM "RegistrationPlan" WHERE "id"=${id}::uuid AND "ownerId"=${req.user.id}::uuid FOR UPDATE`;
      const plan = await tx.registrationPlan.findFirstOrThrow({
        where: { id, ownerId: req.user.id },
      });
      const snapshots = importedSections(plan.sections);
      if (!snapshots || snapshots.some((s) => s.registered))
        throw new UnprocessableEntityException(
          'Phương án đã xác nhận lớp cần được sao chép trước khi chỉnh sửa.',
        );
      return tx.registrationPlan.update({
        where: { id },
        data: {
          title: dto.title.trim(),
          sections: result.selected.map((s) => ({
            kind: 'imported',
            importId: dto.importId,
            code: s.code,
            parentClassCode: s.parentClassCode,
            component: s.component,
            title: `${s.code} · ${s.name}`,
            registered: false,
          })),
        },
      });
    });
  }
  @Post(':id/registered-sections')
  @HttpCode(200)
  async registerSections(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegisteredSectionsDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, req.user.id);
      await tx.$queryRaw`SELECT "id" FROM "RegistrationPlan" WHERE "id"=${id}::uuid AND "ownerId"=${req.user.id}::uuid FOR UPDATE`;
      const plan = await tx.registrationPlan.findFirstOrThrow({
        where: { id, ownerId: req.user.id },
      });
      const snapshots = importedSections(plan.sections);
      if (
        !snapshots ||
        dto.codes.some((code) => !snapshots.some((s) => s.code === code))
      )
        throw new UnprocessableEntityException(
          'Chỉ xác nhận lớp thuộc phương án từ tệp đã lưu.',
        );
      const codes = [
        ...new Set([
          ...snapshots.filter((s) => s.registered).map((s) => s.code),
          ...dto.codes,
        ]),
      ];
      const result = await this.timetables.selection(
        req.user.id,
        snapshots[0]!.importId,
        codes,
        tx,
      );
      if (!result.sectionValidation.valid)
        throw new UnprocessableEntityException(
          result.sectionValidation.issues.map((issue) => issue.message),
        );
      const selectedIds = new Set(result.occurrences.map((o) => o.id));
      if (
        result.conflicts.some(
          (c) => selectedIds.has(c.first) && selectedIds.has(c.second),
        )
      )
        throw new UnprocessableEntityException(
          'Các lớp xác nhận còn trùng giờ với nhau. Hãy kiểm tra các lớp thực tế đã đăng ký.',
        );
      const applied = await this.timetables.apply(
        req.user.id,
        snapshots[0]!.importId,
        codes,
        tx,
        true,
      );
      await this.lifecycle.activate(
        tx,
        req.user.id,
        id,
        snapshots[0]!.importId,
        codes,
      );
      const updated = await tx.registrationPlan.update({
        where: { id },
        data: {
          confirmed: codes.length === snapshots.length,
          sections: snapshots.map((s) => ({
            ...s,
            registered: codes.includes(s.code),
          })) as unknown as Prisma.InputJsonValue,
        },
      });
      return { ...updated, ...applied, registrationVerified: false };
    });
  }
  @Post('preview') @HttpCode(200) previewPlan(
    @Req() r: AuthRequest,
    @Body() dto: PlanDto,
  ) {
    return this.preview(r.user.id, dto.eventIds);
  }
  @Post() async create(@Req() r: AuthRequest, @Body() dto: PlanDto) {
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, r.user.id);
      const preview = await this.preview(r.user.id, dto.eventIds, tx);
      return {
        ...(await tx.registrationPlan.create({
          data: {
            ownerId: r.user.id,
            title: dto.title,
            sections: preview.sections,
          },
        })),
        validation: preview,
      };
    });
  }
  @Patch(':id') async confirm(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmPlanDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, r.user.id);
      await tx.$queryRaw`SELECT "id" FROM "RegistrationPlan" WHERE "id"=${id}::uuid AND "ownerId"=${r.user.id}::uuid FOR UPDATE`;
      const plan = await tx.registrationPlan.findFirstOrThrow({
        where: { id, ownerId: r.user.id },
      });
      const sections = plan.sections;
      if (importedSections(sections))
        throw new UnprocessableEntityException(
          'Chọn các lớp thực tế đã đăng ký qua bước xác nhận riêng của phương án.',
        );
      const ids = Array.isArray(sections)
        ? sections.flatMap((s) =>
            s &&
            typeof s === 'object' &&
            !Array.isArray(s) &&
            typeof s.id === 'string'
              ? [s.id]
              : [],
          )
        : [];
      const preview = await this.preview(r.user.id, ids, tx);
      if (dto.confirmed && !preview.sectionValidation.valid)
        throw new UnprocessableEntityException(
          preview.sectionValidation.issues.map((issue) => issue.message),
        );
      if (dto.confirmed && !preview.valid)
        throw new UnprocessableEntityException(
          'Kế hoạch còn trùng lịch. Không thể xác nhận là lịch hợp lệ.',
        );
      if (
        !dto.confirmed &&
        (await tx.registrationConfirmationGroup.count({
          where: { planId: id, active: true },
        }))
      )
        throw new UnprocessableEntityException(
          'Phương án có nhóm lớp liên kết. Dùng quản lý xác nhận để chọn giữ hoặc gỡ lịch.',
        );
      if (dto.confirmed)
        await this.lifecycle.activateCalendarPlan(tx, r.user.id, id, ids);
      return tx.registrationPlan.update({
        where: { id },
        data: { confirmed: dto.confirmed, sections: preview.sections },
      });
    });
  }
  @Get(':id/confirmation-impact') impact(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConfirmationImpactDto,
  ) {
    return this.lifecycle.impact(
      r.user.id,
      id,
      query.scope ?? 'revoke',
      query.groupId,
    );
  }
  @Post(':id/revoke-confirmation') @HttpCode(200) revoke(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmationChangeDto,
  ) {
    return this.lifecycle.change(r.user.id, id, 'revoke', dto ?? {});
  }
  @ApiBody({ type: ConfirmationChangeDto, required: false })
  @Delete(':id')
  @HttpCode(204)
  async remove(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmationChangeDto,
  ) {
    if (dto?.groupId)
      throw new UnprocessableEntityException(
        'Xóa phương án áp dụng toàn bộ nhóm; không truyền groupId.',
      );
    await this.lifecycle.change(r.user.id, id, 'delete', dto ?? {});
  }
}
@Module({
  imports: [AuthModule, RegistrationLifecycleModule],
  controllers: [PlansController, ImportController],
  providers: [TimetableService],
})
export class PlansModule {}
