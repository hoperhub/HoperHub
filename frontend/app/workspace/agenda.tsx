import Link from 'next/link';
import { StatusBadge } from './ui';

const zone = 'Asia/Ho_Chi_Minh';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const titleFormat = new Intl.DateTimeFormat('vi', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('vi', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const vietnamDay = (value: Date | string = new Date()) => dayFormat.format(typeof value === 'string' ? new Date(value) : value);
export const vietnamTime = (value: string) => timeFormat.format(new Date(value));
export const dayLabel = (value: string) => titleFormat.format(new Date(value + 'T12:00:00+07:00'));
export function shiftDay(value: string, days: number) {
  const date = new Date(value + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type AgendaRow = { id: string; day: string; time: string; title: string; href: string; state?: string; stateLabel?: string; detail?: string };

export function Agenda({ rows }: { rows: AgendaRow[] }) {
  const groups = new Map<string, AgendaRow[]>();
  for (const row of rows) {
    const group = groups.get(row.day) ?? [];
    group.push(row);
    groups.set(row.day, group);
  }
  return <div>{[...groups].map(([day, items]) => <div className="agenda-day" key={day}>
    <h3>{dayLabel(day)}</h3><ul className="agenda-list">{items.map(item => <li key={item.id}>
      <div className="agenda-entry"><div><Link href={item.href}>{item.title}</Link><time>{item.time}</time>{item.detail && <small>{item.detail}</small>}</div>
        {item.state && item.stateLabel && <StatusBadge value={item.state}>{item.stateLabel}</StatusBadge>}</div>
    </li>)}</ul>
  </div>)}</div>;
}
