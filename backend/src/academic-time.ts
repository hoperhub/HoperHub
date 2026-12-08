import { BadRequestException } from '@nestjs/common';

const zone = 'Asia/Ho_Chi_Minh';
const formatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
export const localTime = (date: Date) => formatter.format(date).replace(' ', 'T');
export const localDay = (date = new Date()) => localTime(date).slice(0, 10);
export function utc(local: string) {
  const date = new Date(local + ':00+07:00');
  if (!Number.isFinite(date.getTime()) || localTime(date) !== local || local < '1976-01-01') {
    throw new BadRequestException({ code: 'INVALID_LOCAL_TIME' });
  }
  return date;
}
export function shiftDay(day: string, offset: number) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export const isoWeekday = (day: string) => new Date(day + 'T00:00:00Z').getUTCDay() || 7;
export function expandWeekly(startsOn: string, weeks: number, rules: { weekday: number; time: string; duration_minutes?: number }[] = [
  { weekday: 1, time: '18:00', duration_minutes: 60 },
  { weekday: 3, time: '18:00', duration_minutes: 60 },
  { weekday: 5, time: '18:00', duration_minutes: 60 },
]) {
  const slots: { start: Date; end: Date }[] = [];
  for (let offset = 0; offset < weeks * 7; offset++) {
    const day = shiftDay(startsOn, offset);
    for (const rule of rules) {
      if (rule.weekday !== isoWeekday(day)) continue;
      const start = utc(day + 'T' + rule.time);
      slots.push({ start, end: new Date(start.getTime() + (rule.duration_minutes ?? 60) * 60000) });
    }
  }
  return slots.sort((a, b) => +a.start - +b.start);
}
