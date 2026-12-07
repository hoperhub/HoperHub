import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsUUID,
  IsString, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Clearable, Optional, Text } from './admissions-dto';

export const states = ['active', 'archived'] as const;
export type State = typeof states[number];

export class DirectoryQuery {
  @ApiPropertyOptional() @Optional() @Text(120)
  q?: string;

  @ApiPropertyOptional({ enum: states }) @Optional() @IsIn(states)
  state?: State;

  @ApiPropertyOptional({ default: 1 }) @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000)
  page?: number;

  @ApiPropertyOptional({ default: 25 }) @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number;
}

class Named {
  @ApiProperty() @Text(160)
  name!: string;

  @ApiPropertyOptional({ enum: states }) @Optional() @IsIn(states)
  state?: State;
}

export class StudentInput extends Named {
  @ApiPropertyOptional({ format: 'date', nullable: true, type: String })
  @Clearable() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  birth_date?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String }) @Clearable() @IsUUID('4')
  level_id?: string | null;
}
export class StudentPatch extends PartialType(StudentInput, { skipNullProperties: false }) {}

export class GuardianInput extends Named {
  @ApiPropertyOptional({ nullable: true, type: String }) @Clearable() @IsEmail() @MaxLength(254)
  email?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String }) @Clearable() @Text(32)
  phone?: string | null;
}
export class GuardianPatch extends PartialType(GuardianInput, { skipNullProperties: false }) {}

export class TeacherInput extends Named {
  @ApiPropertyOptional({ nullable: true, type: String }) @Clearable() @IsUUID('4')
  user_id?: string | null;

  @ApiPropertyOptional({ type: [String] }) @Optional() @IsArray() @ArrayMaxSize(20)
  @IsString({ each: true }) @Matches(/\S/, { each: true }) @MaxLength(60, { each: true })
  skills?: string[];
}
export class TeacherPatch extends PartialType(TeacherInput, { skipNullProperties: false }) {}

export class LinkInput {
  @ApiProperty() @IsUUID('4')
  guardian_id!: string;

  @ApiProperty() @Text(48)
  relationship!: string;

  @ApiPropertyOptional() @Optional() @IsBoolean()
  is_primary?: boolean;
}

export class LinkPatch {
  @ApiPropertyOptional() @Optional() @IsBoolean()
  is_primary?: boolean;

  @ApiPropertyOptional() @Optional() @IsBoolean()
  verified?: boolean;
}

export class EndLink {
  @ApiProperty() @Text(240)
  reason!: string;
}

export class AvailabilityQuery {
  @ApiPropertyOptional({ format: 'date' })
  @Optional() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  on?: string;
}

class Window {
  @ApiProperty() @IsInt() @Min(1) @Max(7)
  weekday!: number;
  @ApiProperty() @IsInt() @Min(0) @Max(1439)
  start_minute!: number;
  @ApiProperty() @IsInt() @Min(1) @Max(1440)
  end_minute!: number;
  @ApiProperty({ format: 'date' }) @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  valid_from!: string;
  @ApiPropertyOptional({ format: 'date', nullable: true, type: String })
  @Clearable() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  valid_to?: string | null;
}

export class AvailabilityInput {
  @ApiProperty() @Text(64)
  timezone!: string;
  @ApiProperty({ format: 'date' }) @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  effective_on!: string;
  @ApiProperty({ type: [Window] }) @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => Window)
  windows!: Window[];
}
