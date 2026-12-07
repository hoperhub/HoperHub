import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsISO8601, IsUUID, Matches, Max, Min, ValidateNested } from 'class-validator';
import { Clearable, Optional, Text } from './admissions-dto';
import { DirectoryQuery } from './people-dto';

export const Day = () => (target: object, property: string) => {
  IsISO8601({ strict: true })(target, property);
  Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)(target, property);
};
const id = () => IsUUID('4');
export const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const states = ['active', 'archived'] as const;
export const marks = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;

export class CatalogEntry {
  @Text(160) name!: string;
  @Optional() @Text(160) name_en?: string;
  @Text(48) @Matches(/^[a-z0-9-]+$/) code!: string;
  @Optional() @id() program_id?: string;
}
export class CatalogPatch {
  @Optional() @Text(160) name?: string;
  @Optional() @Text(160) name_en?: string;
  @Optional() @IsIn(['active', 'retired']) state?: string;
}
export class ClassInput {
  @Text(160) name!: string;
  @id() program!: string;
  @Clearable() @id() level_id?: string | null;
  @IsIn(['GROUP', 'ONE_TO_ONE']) kind!: string;
  @IsInt() @Min(1) @Max(500) capacity!: number;
}
export class ClassPatch {
  @Optional() @Text(160) name?: string;
  @Optional() @IsInt() @Min(1) @Max(500) capacity?: number;
  @Optional() @IsIn(states) state?: typeof states[number];
}
export class ClassQuery extends DirectoryQuery {
  @Optional() @id() program_id?: string;
}
export class Assignment {
  @id() teacher_id!: string;
  @Day() starts!: string;
}
export class Placement {
  @id() class_id!: string;
  @Optional() @Day() starts?: string;
}
export class Enroll extends Placement {
  @id() student_id!: string;
}
export class EndEnrollment {
  @Day() ends!: string;
  @IsIn(['completed','withdrawn']) state!: string;
  @Text(240) reason!: string;
}
export class EnrollmentQuery {
  @Optional() @id() student_id?: string;
  @Optional() @id() program_id?: string;
  @Optional() @id() class_id?: string;
  @Optional() @IsIn(['active', 'completed', 'withdrawn']) state?: string;
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page?: number;
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}
export class SessionQuery {
  @Optional() @Day() from?: string;
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(31) days?: number;
  @Optional() @id() class_id?: string;
  @Optional() @id() teacher_id?: string;
  @Optional() @IsIn(['true','false']) incomplete?: string;
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page?: number;
  @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}
export class Slot {
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/) starts!: string;
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/) ends!: string;
}
class WeeklyRule {
  @IsInt() @Min(1) @Max(7) weekday!: number;
  @Matches(clock) time!: string;
  @Optional() @IsInt() @Min(1) @Max(720) duration_minutes?: number;
}
export class Schedule {
  @id() class_id!: string;
  @Day() starts_on!: string;
  @Optional() @IsInt() @Min(1) @Max(12) weeks?: number;
  @Optional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(21) @Type(() => WeeklyRule) @ValidateNested({ each: true })
  rules?: WeeklyRule[];
}
export class SingleSchedule extends Slot {
  @id() class_id!: string;
  @Optional() @IsInt() @Min(1) @Max(12) weeks?: number;
}
export class Version {
  @IsInt() @Min(1) @Max(4294967294) version!: number;
}
export class SessionChange extends Version {
  @IsIn(['reschedule', 'cancel', 'substitute', 'complete']) action!: string;
  @Text(240) reason!: string;
  @Optional() @Matches(/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/) starts?: string;
  @Optional() @Matches(/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/) ends?: string;
  @Optional() @id() teacher_id?: string;
}
class Mark {
  @id() student_id!: string;
  @IsIn(marks) status!: typeof marks[number];
}
export class Attendance extends Version {
  @IsArray() @ArrayMaxSize(500) @Type(() => Mark) @ValidateNested({ each: true }) entries!: Mark[];
}
export class Lesson extends Version {
  @Text(8000) note!: string;
}
