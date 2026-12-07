import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import { Day } from './academic-dto';
import { Optional } from './admissions-dto';
import { reportSections, type Section } from './reporting-rules';

const currencies = ['VND', 'USD'] as const;
const leadStatuses = ['NEW', 'CONTACTED', 'TRIAL_SCHEDULED', 'TRIAL_ATTENDED', 'ENROLLED', 'LOST', 'NO_SHOW'] as const;
const trialStatuses = ['scheduled', 'completed', 'absent', 'cancelled'] as const;
const classStates = ['active', 'archived'] as const;

export class ReportQuery {
  @ApiPropertyOptional({ type: String, format: 'date', description: 'Vietnam business date; required if to is set.' })
  @Optional() @Day() from?: string;
  @ApiPropertyOptional({ type: String, format: 'date', description: 'Inclusive Vietnam business date; required if from is set.' })
  @Optional() @Day() to?: string;
  @ApiPropertyOptional({ type: String, format: 'uuid', description: 'Not supported for the finance section.' })
  @Optional() @IsUUID('4') program_id?: string;
  @ApiPropertyOptional({ enum: currencies })
  @Optional() @IsIn(currencies) currency?: string;
  @ApiPropertyOptional({ enum: leadStatuses })
  @Optional() @IsIn(leadStatuses) lead_status?: string;
  @ApiPropertyOptional({ enum: trialStatuses })
  @Optional() @IsIn(trialStatuses) trial_status?: string;
  @ApiPropertyOptional({ enum: classStates })
  @Optional() @IsIn(classStates) class_state?: string;
}
export class SectionQuery extends ReportQuery {
  @ApiProperty({ enum: ['admissions', 'academics', 'finance'], description: 'Subject to the caller’s role.' })
  @IsIn(reportSections) section!: Section;
}
