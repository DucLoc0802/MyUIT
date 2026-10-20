import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsString,
  Length,
  IsDateString,
  IsIn,
  IsOptional,
  Matches,
  IsArray,
  ArrayUnique,
  ArrayMaxSize,
  IsInt,
  Min,
  Max,
  IsBoolean,
} from 'class-validator';
import { Transform } from 'class-transformer';
export class EventDto {
  @ApiProperty({ maxLength: 120 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  title!: string;
  @ApiProperty({ enum: ['personal', 'study', 'meeting', 'class'] })
  @IsIn(['personal', 'study', 'meeting', 'class'])
  category!: string;
  @ApiProperty({ format: 'date' })
  @IsDateString({ strict: true })
  date!: string;
  @ApiProperty({ example: '09:00' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  start!: string;
  @ApiProperty({ example: '10:00' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  end!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 200)
  location?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;
  @ApiPropertyOptional({
    type: [Number],
    description: 'ISO weekdays 1=Monday through 7=Sunday; empty means one-time',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  weekdays?: number[];
  @ApiPropertyOptional({ format: 'date', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  recurrenceEnd?: string | null;
}
export class UpdateEventDto extends PartialType(EventDto) {}
export class ExceptionDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() cancelled?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 120)
  title?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  start?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  end?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 200)
  location?: string;
}
