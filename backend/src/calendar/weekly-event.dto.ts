import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  IsInt,
  Min,
  Max,
  IsString,
  Length,
  IsIn,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';
export class WeeklyEventDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Retain the same UUID when retrying the same payload.',
  })
  @IsUUID()
  requestId!: string;
  @ApiProperty({
    format: 'date',
    description: 'Local Monday of the chosen week.',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  weekStart!: string;
  @ApiProperty({
    type: [Number],
    minItems: 1,
    maxItems: 7,
    description:
      'ISO weekdays 1 (Monday) through 7 (Sunday); finite dates in this week only.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  weekdays!: number[];
  @ApiProperty({ minimum: 1, maximum: 10 })
  @IsInt()
  @Min(1)
  @Max(10)
  startPeriod!: number;
  @ApiProperty({ minimum: 1, maximum: 10 })
  @IsInt()
  @Min(1)
  @Max(10)
  endPeriod!: number;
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
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;
}
