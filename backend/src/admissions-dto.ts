import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export const leadStatuses = ['NEW', 'CONTACTED', 'TRIAL_SCHEDULED', 'TRIAL_ATTENDED', 'ENROLLED', 'LOST', 'NO_SHOW'] as const;
export const trialStatuses = ['scheduled', 'completed', 'absent', 'cancelled'] as const;
export const internalSources = ['MANUAL', 'REFERRAL', 'PHONE', 'OTHER'] as const;
export const actions = ['reschedule', 'complete', 'mark_absent', 'cancel'] as const;
export type LeadStatus = typeof leadStatuses[number];

export const Optional = () => ValidateIf((_, value) => value !== undefined);
export const Clearable = () => ValidateIf((_, value) => value !== undefined && value !== null);
export const Text = (limit: number) => {
  return (target: object, property: string) => {
    IsString()(target, property);
    MaxLength(limit)(target, property);
    Matches(/\S/)(target, property);
  };
};
const Timestamp = () => {
  return (target: object, property: string) => {
    IsISO8601({ strict: true, strictSeparator: true })(target, property);
    Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/)(target, property);
  };
};

export class PageQuery {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'date-time' })
  @Optional() @Timestamp()
  from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @Optional() @Timestamp()
  to?: string;
}

export class LeadQuery extends PageQuery {
  @ApiPropertyOptional() @Optional() @Text(120)
  q?: string;

  @ApiPropertyOptional({ enum: leadStatuses }) @Optional() @IsIn(leadStatuses)
  status?: LeadStatus;

  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  owner_id?: string;

  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  program_id?: string;

  @ApiPropertyOptional({ enum: ['WEBSITE', ...internalSources] }) @Optional() @IsIn(['WEBSITE', ...internalSources])
  source?: string;
}

export class CreateLead {
  @ApiProperty() @Text(120)
  contact!: string;

  @ApiProperty() @Text(254)
  channel!: string;

  @ApiPropertyOptional() @Optional() @Text(120)
  learner?: string;

  @ApiProperty({ format: 'uuid' }) @IsUUID('4')
  program_id!: string;

  @ApiPropertyOptional({ enum: internalSources }) @Optional() @IsIn(internalSources)
  source?: typeof internalSources[number];
}

export class UpdateLead {
  @ApiPropertyOptional() @Optional() @Text(120)
  contact?: string;

  @ApiPropertyOptional() @Optional() @Text(254)
  channel?: string;

  @ApiPropertyOptional({ nullable: true, type: String }) @Clearable() @Text(120)
  learner?: string | null;

  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  program_id?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String }) @Clearable() @IsUUID('4')
  assigned?: string | null;

  @ApiPropertyOptional() @Optional() @Text(2000)
  note?: string;

  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String }) @Clearable() @Timestamp()
  next_follow_up_at?: string | null;

  @ApiPropertyOptional({ enum: leadStatuses }) @Optional() @IsIn(leadStatuses)
  status?: LeadStatus;

  @ApiPropertyOptional() @Optional() @Text(240)
  close?: string;
}

export class TrialQuery extends PageQuery {
  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  lead_id?: string;

  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  teacher_id?: string;

  @ApiPropertyOptional({ enum: trialStatuses }) @Optional() @IsIn(trialStatuses)
  status?: typeof trialStatuses[number];
}

export class CreateTrial {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4')
  lead_id!: string;

  @ApiProperty({ format: 'uuid' }) @IsUUID('4')
  teacher_id!: string;

  @ApiProperty({ format: 'date-time' }) @Timestamp()
  starts!: string;

  @ApiProperty({ format: 'date-time' }) @Timestamp()
  ends!: string;
}

export class UpdateTrial {
  @ApiProperty({ minimum: 1 }) @Type(() => Number) @IsInt() @Min(1) @Max(4294967295)
  version!: number;

  @ApiProperty({ enum: actions }) @IsIn(actions)
  action!: typeof actions[number];

  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  teacher_id?: string;

  @ApiPropertyOptional({ format: 'date-time' }) @Optional() @Timestamp()
  starts?: string;

  @ApiPropertyOptional({ format: 'date-time' }) @Optional() @Timestamp()
  ends?: string;

  @ApiPropertyOptional() @Optional() @Text(2000)
  outcome?: string;

  @ApiPropertyOptional() @Optional() @Text(2000)
  feedback?: string;
}

export class RequestConversion {
  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  class_id?: string;

  @ApiPropertyOptional({ format: 'date' }) @Optional() @IsISO8601({ strict: true }) @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  starts?: string;

  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  student_id?: string;

  @ApiPropertyOptional() @Optional() @Text(120)
  student_name?: string;

  @ApiPropertyOptional({ format: 'uuid' }) @Optional() @IsUUID('4')
  guardian_id?: string;

  @ApiPropertyOptional() @Optional() @Text(160)
  guardian_name?: string;

  @ApiPropertyOptional() @Optional() @Text(48)
  relationship?: string;
}
