import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsDateString,
  IsIn,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  Max,
  Length,
} from 'class-validator';
export class CreateGoalDto {
  @ApiProperty({ maxLength: 120 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  title!: string;
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;
  @ApiProperty({ format: 'date' })
  @IsDateString({ strict: true })
  startDate!: string;
  @ApiProperty({ format: 'date' })
  @IsDateString({ strict: true })
  endDate!: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() reminder?: boolean;
  @ApiPropertyOptional({ enum: ['blue', 'violet', 'amber'] })
  @IsOptional()
  @IsIn(['blue', 'violet', 'amber'])
  color?: string;
}
export class UpdateGoalDto extends PartialType(CreateGoalDto) {
  @ApiPropertyOptional({
    enum: ['active', 'completed', 'archived'],
    description:
      'Explicit lifecycle change. Completing records a server timestamp and disables reminders; reopening clears completedAt without enabling reminders. Repeated completion preserves its timestamp.',
  })
  @IsOptional()
  @IsIn(['active', 'completed', 'archived'])
  status?: string;
}
export class JournalDto {
  @ApiPropertyOptional({ maxLength: 10000 })
  @IsOptional()
  @IsString()
  @Length(0, 10000)
  note?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 10, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  rating?: number | null;
}
