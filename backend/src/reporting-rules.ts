import { BadRequestException } from '@nestjs/common';
import { localDay, shiftDay, utc } from './academic-time';

export const reportSections = ['admissions', 'academics', 'finance', 'teacher', 'identity'] as const;
export type Section = typeof reportSections[number];
export const sectionAccess: Record<string, readonly Section[]> = {
  ceo: ['admissions', 'academics', 'finance'],
  admissions: ['admissions'],
  academic: ['academics'],
  finance: ['finance'],
  teacher: ['teacher'],
  admin: ['admissions', 'academics', 'finance', 'identity'],
};

export function reportRange(from?: string, to?: string, now = new Date()) {
  const today = localDay(now);
  if (Boolean(from) !== Boolean(to)) throw new BadRequestException({ code: 'DATE_PAIR_REQUIRED' });
  const first = from ?? today.slice(0, 7) + '-01';
  const last = to ?? today;
  if (last < first || last >= '9999-12-31') throw new BadRequestException({ code: 'INVALID_REPORT_RANGE' });
  const start = utc(first + 'T00:00');
  const end = utc(shiftDay(last, 1) + 'T00:00');
  if (+end - +start > 366 * 86400000) throw new BadRequestException({ code: 'INVALID_REPORT_RANGE' });
  const cutoff = new Date(Math.min(+end, +now));
  // Event columns are DATETIME(3). Include committed events in the current millisecond,
  // but never include events at the next business day's midnight for a closed period.
  const asOfEnd = new Date(Math.min(+end, +now + 1));
  return { from: first, to: last, today, start, end, cutoff, asOfEnd, now };
}

export function ratio(numerator: number, denominator: number) {
  return denominator ? Math.round(numerator * 1000 / denominator) / 10 : null;
}
