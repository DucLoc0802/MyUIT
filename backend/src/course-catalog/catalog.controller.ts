import {
  Controller,
  Get,
  Module,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AuthModule } from '../auth/auth.controller';
import { AuthRequest, SessionGuard } from '../common/http';
import { CatalogService } from './catalog.service';
import { CatalogQuery } from './catalog.rules';
import {
  catalogCourseSchema,
  catalogOptionsSchema,
  catalogResultSchema,
} from './catalog.schema';

export class CatalogQueryDto implements CatalogQuery {
  @ApiPropertyOptional({
    description: 'Course code or name only; Vietnamese accent insensitive',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  major?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  programId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  knowledgeGroup?: string;
  @ApiPropertyOptional({ enum: ['all', 'required', 'elective'] })
  @IsOptional()
  @IsIn(['all', 'required', 'elective'])
  requirementType?: 'all' | 'required' | 'elective';
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;
  @ApiPropertyOptional({ default: 20, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}
@ApiTags('Course Catalog')
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('courses')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get('options')
  @ApiOkResponse({ schema: catalogOptionsSchema })
  options(@Req() r: AuthRequest) {
    return this.catalog.options(r.user.academicProfile);
  }
  @Get()
  @ApiOkResponse({ schema: catalogResultSchema })
  search(@Query() query: CatalogQueryDto) {
    return this.catalog.search(query);
  }
  @Get(':code')
  @ApiOkResponse({ schema: catalogCourseSchema })
  detail(@Param('code') code: string) {
    return this.catalog.detail(code);
  }
}
@Module({
  imports: [AuthModule],
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
