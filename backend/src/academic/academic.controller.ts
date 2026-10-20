import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiOkResponse,
} from '@nestjs/swagger';
import {
  IsString,
  Length,
  IsInt,
  Min,
  Max,
  IsNumber,
  IsOptional,
  Equals,
  IsBoolean,
  Matches,
} from 'class-validator';
import { Prisma } from '@prisma/client';
import { AuthModule } from '../auth/auth.controller';
import { AuthRequest, SessionGuard } from '../common/http';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogModule } from '../course-catalog/catalog.controller';
import { AcademicProfileService } from './academic-profile.service';
import { ProfileSelection } from './academic.rules';
import {
  academicOptionsSchema,
  academicCurriculumSchema,
  academicProfileSchema,
} from './academic.schema';
export class AcademicProfileDto {
  @ApiProperty({ enum: ['uit'] }) @Equals('uit') universityId!: string;
  @ApiProperty() @IsString() @Length(1, 80) majorId!: string;
  @ApiProperty() @IsInt() @Min(1950) @Max(2100) admissionYear!: number;
  @ApiProperty({ enum: ['regular'] })
  @Equals('regular')
  trainingModeId!: string;
  @ApiProperty() @IsString() @Length(0, 80) specializationId!: string;
  @ApiProperty() @IsString() @Length(0, 80) programId!: string;
  @ApiProperty() @IsString() @Length(0, 60) currentSemesterId!: string;
  @ApiProperty({
    description:
      'SHA-256 revision from GET profile; prevents overwriting concurrent edits',
  })
  @Matches(/^[a-f0-9]{64}$/)
  revision!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  confirmCurriculumChange?: boolean;
}
export class RecordDto {
  @ApiProperty() @IsString() @Length(1, 40) courseCode!: string;
  @ApiProperty() @IsString() @Length(1, 200) courseName!: string;
  @ApiProperty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  credits!: number;
  @ApiPropertyOptional({
    nullable: true,
    description: 'User-entered raw grade, no official scale assumed',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  grade?: number | null;
  @ApiProperty() @IsString() @Length(1, 60) semester!: string;
}
@ApiTags('Academic')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('academic')
export class AcademicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: AcademicProfileService,
  ) {}
  @Get('profile') @ApiOkResponse({ schema: academicProfileSchema }) profile(
    @Req() r: AuthRequest,
  ) {
    return this.profiles.profile(r.user.academicProfile);
  }
  @Get('options') @ApiOkResponse({ schema: academicOptionsSchema }) options() {
    return this.profiles.options();
  }
  @Get('curriculum')
  @ApiOkResponse({ schema: academicCurriculumSchema })
  curriculum(@Req() r: AuthRequest) {
    return this.profiles.curriculum(r.user.academicProfile);
  }
  @Put('profile') async saveProfile(
    @Req() r: AuthRequest,
    @Body() dto: AcademicProfileDto,
  ) {
    return this.profiles.save(
      r.user.id,
      dto as AcademicProfileDto & ProfileSelection,
    );
  }
  @Delete('profile') @HttpCode(204) async deleteProfile(@Req() r: AuthRequest) {
    await this.prisma.user.update({
      where: { id: r.user.id },
      data: { academicProfile: Prisma.DbNull },
    });
  }
  @Get('records') records(@Req() r: AuthRequest) {
    return this.prisma.studentCourseRecord.findMany({
      where: { ownerId: r.user.id },
      orderBy: [{ semester: 'desc' }, { courseCode: 'asc' }],
    });
  }
  @Post('records') record(@Req() r: AuthRequest, @Body() dto: RecordDto) {
    return this.prisma.studentCourseRecord.create({
      data: { ...dto, ownerId: r.user.id },
    });
  }
  @Put('records/:id') async updateRecord(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordDto,
  ) {
    await this.prisma.studentCourseRecord.findFirstOrThrow({
      where: { id, ownerId: r.user.id },
    });
    return this.prisma.studentCourseRecord.update({ where: { id }, data: dto });
  }
  @Delete('records/:id') @HttpCode(204) async deleteRecord(
    @Req() r: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.prisma.studentCourseRecord.findFirstOrThrow({
      where: { id, ownerId: r.user.id },
    });
    await this.prisma.studentCourseRecord.delete({ where: { id } });
  }
  @Post('analyses') @HttpCode(200) async analyze(@Req() r: AuthRequest) {
    const count = await this.prisma.studentCourseRecord.count({
      where: { ownerId: r.user.id },
    });
    return {
      status: 'insufficient_data',
      recordCount: count,
      missing: [
        ...(!r.user.academicProfile ? ['academic_profile'] : []),
        ...(count === 0 ? ['course_records'] : []),
        'verified_curriculum',
        'verified_grade_regulations',
      ],
      findings: [],
      message:
        'Chưa thể tính GPA, tín chỉ tích lũy hoặc đề xuất học phần khi thiếu nguồn chính thức. Dữ liệu đã nhập không phải kết quả học tập chính thức.',
    };
  }
}
@Module({
  imports: [AuthModule, CatalogModule],
  controllers: [AcademicController],
  providers: [AcademicProfileService],
})
export class AcademicModule {}
