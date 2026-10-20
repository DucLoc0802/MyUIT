import { publicCurriculum } from './curriculum.presentation';
import {
  curriculumDetailSchema,
  curriculumSelectionSchema,
} from './curriculum.schema';
import {
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Put,
  Query,
  Req,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiProperty,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsString,
  IsOptional,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from '../auth/auth.controller';
import { AuthRequest, SessionGuard } from '../common/http';
import { jsonValue, readCurrentCurricula } from './curriculum.store';
import {
  parseCurriculum,
  validateCurriculumSelection,
  specializationsFor,
  type CurriculumSelectionInput,
} from './curriculum.rules';

class AllocationDto {
  @ApiProperty() @IsString() @Length(1, 40) courseCode!: string;
  @ApiProperty() @IsString() @Length(1, 120) groupId!: string;
}
class CurriculumQueryDto {
  @IsOptional() @IsString() @Length(1, 160) versionId?: string;
  @IsOptional() @IsString() @Length(0, 80) specializationId?: string;
}
class SelectionDto implements CurriculumSelectionInput {
  @ApiProperty() @IsInt() @Min(0) @Max(2147483646) revision!: number;
  @ApiProperty() @IsString() @Length(1, 160) versionId!: string;
  @ApiProperty() @IsString() @Length(0, 80) specializationId!: string;
  @ApiProperty() @IsString() @Length(0, 80) pathwayId!: string;
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  seminarCourseCodes!: string[];
  @ApiProperty({ type: [AllocationDto] })
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => AllocationDto)
  allocations!: AllocationDto[];
  @ApiProperty() @IsBoolean() confirmChange!: boolean;
}
@Injectable()
export class CurriculumService {
  constructor(private readonly db: PrismaService) {}
  async list() {
    return (await readCurrentCurricula(this.db)).map(
      ({ versionId, document: d }) => ({
        id: d.curriculum_id,
        versionId,
        name: d.program.name,
        cohort: null,
        curriculumVersion: null,
        verificationStatus: 'needs_review',
        courseCount: d.course_memberships.length,
        specializations: specializationsFor(d).map((s) => ({
          id: s.id,
          name: s.name,
        })),
      }),
    );
  }
  async detail(id: string, versionId?: string, specializationId = '') {
    const c = await this.db.curriculum.findUnique({ where: { id } });
    if (!c)
      throw new NotFoundException(
        'Chưa có chương trình này. Hãy kiểm tra dữ liệu đã nhập.',
      );
    const v = await this.db.curriculumVersion.findFirst({
      where: { id: versionId ?? c.currentVersionId, curriculumId: id },
    });
    if (!v)
      throw new NotFoundException('Không tìm thấy bản dữ liệu chương trình.');
    const d = parseCurriculum(v.document);
    if (
      specializationId &&
      !specializationsFor(d).some((s) => s.id === specializationId)
    )
      throw new UnprocessableEntityException('Chuyên ngành không hợp lệ.');
    return publicCurriculum(d, v.id, specializationId);
  }
  async selection(ownerId: string) {
    const row = await this.db.studentCurriculumSelection.findUnique({
      where: { ownerId },
      include: { version: true },
    });
    if (!row?.version)
      return {
        revision: row?.revision ?? 0,
        selection: null,
        assessment: null,
      };
    const input = {
      versionId: row.version.id,
      specializationId: row.specializationId,
      pathwayId: row.pathwayId,
      seminarCourseCodes: row.seminarCourseCodes,
      allocations:
        row.allocations as unknown as CurriculumSelectionInput['allocations'],
    };
    const d = parseCurriculum(row.version.document);
    return {
      revision: row.revision,
      selection: { ...input, curriculumId: d.curriculum_id },
      assessment: validateCurriculumSelection(d, input),
    };
  }
  async save(ownerId: string, dto: SelectionDto) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "User" WHERE "id"=${ownerId}::uuid FOR UPDATE`,
      );
      const row = await tx.studentCurriculumSelection.findUnique({
        where: { ownerId },
      });
      if ((row?.revision ?? 0) !== dto.revision)
        throw new ConflictException(
          'Lựa chọn chương trình đã thay đổi. Tải lại trước khi lưu.',
        );
      const version = await tx.curriculumVersion.findUnique({
        where: { id: dto.versionId },
      });
      if (!version)
        throw new UnprocessableEntityException(
          'Bản dữ liệu chương trình không tồn tại.',
        );
      if (
        row?.versionId &&
        (row.versionId !== dto.versionId ||
          row.specializationId !== dto.specializationId) &&
        !dto.confirmChange
      )
        throw new ConflictException(
          'Cần xác nhận đổi chương trình hoặc chuyên ngành; kế hoạch và điểm được giữ nguyên.',
        );
      try {
        validateCurriculumSelection(parseCurriculum(version.document), dto);
      } catch (e) {
        throw new UnprocessableEntityException(
          e instanceof Error ? e.message : 'Lựa chọn không hợp lệ.',
        );
      }
      const data = {
        versionId: dto.versionId,
        specializationId: dto.specializationId,
        pathwayId: dto.pathwayId,
        seminarCourseCodes: dto.seminarCourseCodes,
        allocations: jsonValue(dto.allocations),
      };
      await tx.studentCurriculumSelection.upsert({
        where: { ownerId },
        create: { ownerId, ...data, revision: 1 },
        update: { ...data, revision: { increment: 1 } },
      });
    });
    return this.selection(ownerId);
  }
}
@ApiTags('Curricula')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('curricula')
export class CurriculumController {
  constructor(private readonly service: CurriculumService) {}
  @Get()
  @ApiOkResponse({
    description:
      'Reference curricula. No verified cohort or graduation eligibility.',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'id',
          'versionId',
          'name',
          'courseCount',
          'specializations',
          'cohort',
          'curriculumVersion',
          'verificationStatus',
        ],
        properties: {
          id: { type: 'string' },
          versionId: { type: 'string' },
          name: { type: 'string' },
          courseCount: { type: 'integer' },
          specializations: {
            type: 'array',
            items: {
              type: 'object',
              properties: { id: { type: 'string' }, name: { type: 'string' } },
            },
          },
          cohort: { type: 'string', nullable: true },
          curriculumVersion: { type: 'string', nullable: true },
          verificationStatus: { type: 'string', enum: ['needs_review'] },
        },
      },
    },
  })
  list() {
    return this.service.list();
  }
  @Get(':id')
  @ApiQuery({ name: 'versionId', required: false })
  @ApiQuery({ name: 'specializationId', required: false })
  @ApiOkResponse({
    description:
      'Pinned or current curriculum, groups, course observations, requirements, alternatives, pathways and unresolved rules. Sources are excerpts, not verification of graduation eligibility.',
    schema: curriculumDetailSchema,
  })
  detail(@Param('id') id: string, @Query() query: CurriculumQueryDto) {
    return this.service.detail(id, query.versionId, query.specializationId);
  }
}
@ApiTags('Curricula')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('academic/curriculum-selection')
export class CurriculumSelectionController {
  constructor(private readonly service: CurriculumService) {}
  @Get()
  @ApiOkResponse({
    description:
      'Owner-scoped pinned curriculum selection with revision and non-certifying seminar credit assessment.',
    schema: curriculumSelectionSchema,
  })
  read(@Req() r: AuthRequest) {
    return this.service.selection(r.user.id);
  }
  @Put()
  @ApiOkResponse({
    description:
      'Saves selection only; never rewrites plans, profile, grades or timetable.',
    schema: curriculumSelectionSchema,
  })
  save(@Req() r: AuthRequest, @Body() dto: SelectionDto) {
    return this.service.save(r.user.id, dto);
  }
}
@Module({
  imports: [AuthModule],
  controllers: [CurriculumController, CurriculumSelectionController],
  providers: [CurriculumService],
  exports: [CurriculumService],
})
export class CurriculumModule {}
