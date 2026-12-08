import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsUUID, Matches, Max, Min, ValidateNested } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Optional, Text } from './admissions-dto';
import { Day } from './academic-dto';
import { moneyPattern } from './finance-money';

const currencies = ['VND', 'USD'];
const methods = ['cash', 'transfer'];
const month = /^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/;

export class FinanceQuery {
  @ApiPropertyOptional() @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000)
  page?: number;
  @ApiPropertyOptional() @Optional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number;
  @ApiPropertyOptional({ enum: currencies }) @Optional() @IsIn(currencies)
  currency?: string;
}
export class PlanQuery extends FinanceQuery {
  @ApiPropertyOptional() @Optional() @IsUUID('4') program_id?: string;
  @ApiPropertyOptional() @Optional() @Day() on?: string;
}
export class InvoiceQuery extends FinanceQuery {
  @ApiPropertyOptional() @Optional() @Matches(month) period?: string;
  @ApiPropertyOptional({ enum: ['draft','issued'] }) @Optional() @IsIn(['draft','issued']) state?: string;
}
export class PaymentQuery extends FinanceQuery {
  @ApiPropertyOptional({ enum: ['recorded','confirmed'] }) @Optional() @IsIn(['recorded','confirmed']) state?: string;
  @ApiPropertyOptional({ enum: methods }) @Optional() @IsIn(methods) method?: string;
  @ApiPropertyOptional() @Optional() @Day() from?: string;
  @ApiPropertyOptional() @Optional() @Day() to?: string;
}
export class LookupQuery extends FinanceQuery {
  @ApiPropertyOptional() @Optional() @Text(120) q?: string;
}
export class PlanInput {
  @ApiProperty() @IsUUID('4') program_id!: string;
  @ApiProperty({ enum: currencies }) @IsIn(currencies) currency!: string;
  @ApiProperty({ type: String }) @Matches(moneyPattern) amount!: string;
  @ApiProperty() @Day() valid_from!: string;
  @ApiPropertyOptional() @Optional() @Day() valid_to?: string;
}
export class ClosePlan {
  @ApiProperty() @Day() valid_to!: string;
}
export class InvoiceInput {
  @ApiProperty() @IsUUID('4') enrollment_id!: string;
  @ApiProperty() @Matches(month) period!: string;
  @ApiProperty() @Day() due_on!: string;
  @ApiProperty({ enum: currencies }) @IsIn(currencies) currency!: string;
}
export class Discount {
  @ApiProperty({ type: String }) @Matches(moneyPattern) amount!: string;
  @ApiProperty() @Text(240) reason!: string;
}
export class RecordPayment {
  @ApiPropertyOptional() @Optional() @IsUUID('4') payer_guardian_id?: string;
  @ApiPropertyOptional() @Optional() @Text(160) payer_name?: string;
  @ApiProperty({ type: String }) @Matches(moneyPattern) amount!: string;
  @ApiProperty({ enum: currencies }) @IsIn(currencies) currency!: string;
  @ApiProperty({ enum: methods }) @IsIn(methods) method!: string;
  @ApiPropertyOptional() @Optional() @Text(120) reference?: string;
  @ApiProperty() @Day() received_on!: string;
}
class AllocationItem {
  @ApiProperty() @IsUUID('4') invoice_id!: string;
  @ApiProperty({ type: String }) @Matches(moneyPattern) amount!: string;
}
export class Allocate {
  @ApiProperty({ type: [AllocationItem] }) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100)
  @Type(() => AllocationItem) @ValidateNested({ each: true }) items!: AllocationItem[];
}
export class EmptyBody {}
