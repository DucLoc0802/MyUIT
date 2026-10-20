import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  UnprocessableEntityException,
  HttpCode,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsString,
  Length,
} from 'class-validator';
import { createHash } from 'node:crypto';
import { TimetableService } from './timetable.service';
import { Worker } from 'node:worker_threads';
import { resolve } from 'node:path';
import { Prisma } from '@prisma/client';
import { AuthRequest, SessionGuard } from '../common/http';
import { PrismaService } from '../prisma/prisma.service';
import { PERIOD_STARTS, TimetableSection } from './timetable.rules';
import { annotateSections } from './section-groups';

class UploadTimetableDto {
  @ApiProperty({
    enum: ['true'],
    description: 'Accept the displayed owner-confirmed timetable conventions',
  })
  @Equals('true')
  confirmedConventions!: string;
}
export class SelectTimetableDto {
  @ApiProperty({ type: [String], maxItems: 30 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  codes!: string[];
}
let parsing = 0;
async function readWorkbook(bytes: Buffer): Promise<TimetableSection[]> {
  if (parsing >= 2)
    throw new HttpException(
      'Đang xử lý tệp khác. Vui lòng thử lại sau.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  parsing++;
  try {
    return await new Promise((resolveResult, reject) => {
      const worker = new Worker(resolve(__dirname, 'timetable.worker.js'), {
        workerData: { bytes, periodMinutes: 45 },
        resourceLimits: { maxOldGenerationSizeMb: 192 },
      });
      const timeout = setTimeout(() => {
        void worker.terminate();
        reject(
          new UnprocessableEntityException(
            'Tệp quá phức tạp; vui lòng dùng tệp UIT gốc nhỏ hơn.',
          ),
        );
      }, 15000);
      worker.once(
        'message',
        (message: { sections?: TimetableSection[]; error?: string }) => {
          clearTimeout(timeout);
          void worker.terminate();
          if (message.sections) resolveResult(message.sections);
          else
            reject(
              new UnprocessableEntityException(
                message.error ?? 'Không đọc được tệp.',
              ),
            );
        },
      );
      worker.once('error', () => {
        clearTimeout(timeout);
        reject(
          new UnprocessableEntityException(
            'Tệp không hợp lệ hoặc vượt giới hạn xử lý.',
          ),
        );
      });
      worker.once('exit', (code) => {
        clearTimeout(timeout);
        if (code !== 0)
          reject(
            new UnprocessableEntityException('Không thể hoàn tất đọc tệp.'),
          );
      });
    });
  } finally {
    parsing--;
  }
}
@ApiTags('Timetable import')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('timetable-imports')
export class ImportController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timetables: TimetableService,
  ) {}
  @Get('capabilities') capabilities() {
    return {
      status: 'supported_sample',
      supportedFormats: ['.xlsx'],
      periodMinutes: 45,
      periodStarts: PERIOD_STARTS,
      timezone: 'Asia/Ho_Chi_Minh',
      maxBytes: 2 * 1024 * 1024,
      message:
        'Mẫu TKB LT/TKB TH UIT. Dùng giờ chủ dự án cung cấp, mỗi tiết 45 phút; CACHTUAN=2 tính từ tuần NBD. HT2 không có lịch cố định; 0 trong chuỗi tiết là tiết 10. Tiết 12–14 cần kiểm tra.',
    };
  }
  @Get('latest') async latest(@Req() req: AuthRequest) {
    const value = await this.prisma.timetableImport.findFirst({
      where: { ownerId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return value ? this.timetables.catalog(value) : null;
  }
  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'confirmedConventions'],
      properties: {
        file: { type: 'string', format: 'binary' },
        confirmedConventions: { type: 'string', enum: ['true'] },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 2 * 1024 * 1024,
        files: 1,
        fields: 1,
        parts: 2,
        fieldSize: 100,
      },
    }),
  )
  async upload(
    @Req() req: AuthRequest,
    @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined,
    @Body() dto: UploadTimetableDto,
  ) {
    if (dto.confirmedConventions !== 'true')
      throw new UnprocessableEntityException('Cần xác nhận quy ước giờ học.');
    if (
      !file ||
      !/\.xlsx$/i.test(file.originalname) ||
      file.buffer.length < 4 ||
      file.buffer.readUInt32LE(0) !== 0x04034b50
    )
      throw new UnprocessableEntityException(
        'Chọn tệp Excel .xlsx đúng mẫu UIT (tối đa 2 MB).',
      );
    const digest = createHash('sha256')
      .update('uit-tkb-v1-owner-times-45')
      .update(file.buffer)
      .digest('hex');
    const existing = await this.prisma.timetableImport.findUnique({
      where: { ownerId_digest: { ownerId: req.user.id, digest } },
    });
    if (existing) return this.timetables.catalog(existing);
    const sections = annotateSections(await readWorkbook(file.buffer));
    return this.timetables.catalog(
      await this.prisma.timetableImport.upsert({
        where: { ownerId_digest: { ownerId: req.user.id, digest } },
        update: {},
        create: {
          ownerId: req.user.id,
          digest,
          fileName: file.originalname.slice(0, 200),
          periodMinutes: 45,
          sections: sections as unknown as Prisma.InputJsonValue,
        },
      }),
    );
  }
  @Get(':id/schedule') schedule(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.timetables.schedule(req.user.id, id);
  }
  @Get(':id') async get(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.timetables.catalog(
      await this.prisma.timetableImport.findFirstOrThrow({
        where: { id, ownerId: req.user.id },
      }),
    );
  }
  @Post(':id/preview')
  @HttpCode(200)
  async preview(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SelectTimetableDto,
  ) {
    const result = await this.timetables.selection(req.user.id, id, dto.codes);
    return {
      occurrences: result.occurrences,
      conflicts: result.conflicts,
      unresolved: result.unresolved,
      missingTheory: result.missingTheory,
      sectionValidation: result.sectionValidation,
      conflictCheckComplete: result.unresolved.length === 0,
      registrationVerified: false,
    };
  }
  @Post(':id/apply')
  @HttpCode(200)
  async apply(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SelectTimetableDto,
  ) {
    const result = await this.timetables.selection(req.user.id, id, dto.codes);
    const applied = await this.timetables.apply(req.user.id, id, dto.codes);
    return {
      ...applied,
      unresolved: result.unresolved,
      conflictCount: result.conflicts.length,
      registrationVerified: false,
    };
  }
}
