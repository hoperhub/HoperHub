'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { json } from '../workspace/api';
import { Field, Select } from '../workspace/forms';
import { Agenda, dayLabel, vietnamDay, vietnamTime } from '../workspace/agenda';
import { PageContainer, Button, DataCard, EmptyState, ErrorState, FilterBar, ResultsRegion, PageHeader } from '../workspace/ui';
import { formatMoney } from '../finance/money';
import { TaskSummary } from '../tasks/tasks';
import { Icon } from '../workspace/shell';
import './reporting.css';

const sectionsByRole: Record<string, string[]> = {
  ceo: ['admissions', 'academics', 'finance'], admissions: ['admissions'],
  academic: ['academics'], finance: ['finance'], teacher: ['teacher'], admin: ['admissions', 'academics', 'finance', 'identity'],
};
const names: Record<string, string> = {
  admissions: 'Tuyển sinh', academics: 'Học vụ', finance: 'Tài chính', teacher: 'Lịch dạy', identity: 'Tài khoản',
  new_leads: 'Lead mới trong kỳ', converted: 'Lead đã ghi danh đến thời điểm chốt', conversion_rate: 'Tỷ lệ ghi danh',
  trial_attendance_rate: 'Tỷ lệ có mặt trong các buổi có kết quả', pending_followups: 'Lead cần liên hệ',
  upcoming_trials: 'Buổi học thử sắp tới', upcoming_sessions: 'Buổi học sắp tới',
  active_classes: 'Lớp đang hoạt động hôm nay', active_students: 'Học viên có ghi danh hiệu lực hôm nay',
  active_accounts: 'Tài khoản đang hoạt động', locked_accounts: 'Tài khoản bị khóa',
  lead_funnel: 'Pipeline của Lead mới theo trạng thái hiện tại', trial_outcomes: 'Kết quả học thử theo lịch buổi trong kỳ',
  lead_trend: 'Lead mới theo ngày', class_trend: 'Số lớp có buổi học không hủy theo ngày',
  student_trend: 'Học viên bắt đầu ghi danh theo ngày', followups: 'Lịch liên hệ còn mở',
  trials: 'Buổi học thử sắp tới', sessions: 'Buổi học sắp tới', overdue: 'Hóa đơn quá hạn tại thời điểm chốt',
  NEW: 'Mới', CONTACTED: 'Đã liên hệ', TRIAL_SCHEDULED: 'Đã đặt lịch', TRIAL_ATTENDED: 'Đã học thử',
  ENROLLED: 'Đã ghi danh', LOST: 'Đã đóng', NO_SHOW: 'Vắng mặt',
  scheduled: 'Đã đặt', completed: 'Hoàn tất', absent: 'Vắng mặt', cancelled: 'Đã hủy',
  active: 'Đang hoạt động', archived: 'Lưu trữ',
};
const choices = (ids: string[]) => ids.map(id => ({ id, name: names[id] ?? id }));
const clock = new Intl.DateTimeFormat('vi', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });
type Series = { key: string; rows: { label: string; value: number }[] };
type Queue = { key: string; rows: { id: string; label: string; at: string; state?: string }[] };
type Section = { key: string; metrics: { key: string; value: number | null }[]; charts: Series[];
  queues: Queue[];
  by_currency?: { currency: string; collected: string; allocated: string; outstanding: string; unapplied: string; overdue: number }[] };
type Summary = { sections: Section[]; from: string; to: string; cutoff: string };

function Bars({ data, collapsed = false }: { data: Series; collapsed?: boolean }) {
  const max = Math.max(1, ...data.rows.map(row => row.value));
  return <details className="report-chart" open={!collapsed && data.rows.length <= 12}>
    <summary>{names[data.key]}</summary>
    {data.rows.length === 0 ? <p>Không có dữ liệu trong kỳ.</p> : <table aria-label={names[data.key]}>
      <thead><tr><th scope="col">Nhóm / ngày</th><th scope="col">Số lượng</th></tr></thead>
      <tbody>{data.rows.map(row => <tr key={row.label}>
        <th scope="row">{names[row.label] ?? row.label}</th>
        <td><span className="report-bar" aria-hidden="true" style={{ width: 75 * row.value / max + '%' }} /> {row.value}</td>
      </tr>)}</tbody>
    </table>}
  </details>;
}

function StudentTrend({ data }: { data: Series }) {
  if (!data.rows.length) return <DataCard><h2>Xu hướng ghi danh</h2><EmptyState title="Không có dữ liệu trong kỳ." /></DataCard>;
  const max = Math.max(1, ...data.rows.map(row => row.value));
  const points = data.rows.map((row, index) => [16 + 508 * index / Math.max(1, data.rows.length - 1), 132 - 112 * row.value / max]);
  const path = points.map(point => point.join(',')).join(' ');
  return <DataCard className="dashboard-trend">
    <h2>Xu hướng ghi danh</h2>
    <svg viewBox="0 0 540 150" preserveAspectRatio="none" aria-hidden="true">
      {[20, 57, 95, 132].map(y => <line key={y} x1="16" x2="524" y1={y} y2={y} />)}
      <polygon points={`16,132 ${path} ${points.at(-1)![0]},132`} />
      <polyline points={path} />
      {[points[0], points.at(-1)!].slice(0, points.length).map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" />)}
    </svg>
    <div className="trend-period"><span>{data.rows[0].label}</span><span>{data.rows.length > 1 && data.rows.at(-1)?.label}</span></div>
    <Bars data={data} collapsed />
  </DataCard>;
}

const sources: Record<string, string> = {
  followups: '/hub/leads/', trials: '/hub/trials/', sessions: '/hub/schedule/', overdue: '/hub/invoices/',
};
const count = new Intl.NumberFormat('vi-VN');

function QueueView({ queue, dashboard }: { queue: Queue; dashboard?: boolean }) {
  const source = sources[queue.key];
  if (!source) return null;
  const byDay = dashboard && ['sessions', 'trials'].includes(queue.key);
  const today = vietnamDay();
  const todayRows = byDay ? queue.rows.filter(row => vietnamDay(row.at) === today) : [];
  const laterRows = byDay ? queue.rows.filter(row => vietnamDay(row.at) !== today) : queue.rows;
  const list = (rows: Queue['rows']) => <ul>{rows.map(row => <li key={row.id}>
    <Link href={source + row.id}>{row.label}</Link>
    <span>{row.at.length === 10 ? row.at : clock.format(new Date(row.at))}
      {row.state ? ' · ' + (names[row.state] ?? row.state) : ''}</span>
  </li>)}</ul>;
  return <DataCard className="report-queue">
    <h3>{names[queue.key]}</h3>
    {queue.rows.length === 0 ? <EmptyState title="Không có mục nào." /> : <>
      {todayRows.length > 0 && <><h4>Hôm nay</h4>{list(todayRows)}</>}
      {laterRows.length > 0 && <>{byDay && <h4>Những ngày tới</h4>}{list(laterRows)}</>}
    </>}
  </DataCard>;
}

function TeacherOverview({ section }: { section: Section }) {
  const events = section.queues.flatMap(queue => queue.rows.map(row => ({
    ...row,
    title: queue.key === 'trials' ? 'Buổi học thử' : row.label,
    href: (queue.key === 'trials' ? '/teacher/trials/' : '/teacher/schedule/') + row.id,
    cta: queue.key === 'trials' ? 'Mở buổi học thử' : 'Mở buổi học',
  }))).sort((left, right) => Date.parse(left.at) - Date.parse(right.at));
  const next = events[0];
  return <>
    <DataCard className="teacher-next">
      <h2>Buổi tiếp theo</h2>
      {next ? <><h3>{next.title}</h3><p>{dayLabel(vietnamDay(next.at))} · {vietnamTime(next.at)} (giờ Việt Nam)</p>
        <Link className="button" href={next.href}>{next.cta}</Link></> : <EmptyState title="Chưa có buổi được phân công trong 7 ngày tới."
        action={<Link href="/teacher/schedule">Mở lịch dạy</Link>} />}
    </DataCard>
    <section className="report-section"><h2>Lịch cá nhân sắp tới</h2>
      {events.length ? <Agenda rows={events.map(row => ({
        id: row.id, day: vietnamDay(row.at), time: vietnamTime(row.at), title: row.title,
        href: row.href, state: row.state, stateLabel: row.state ? names[row.state] : undefined,
      }))} /> : <EmptyState title="Chưa có lịch dạy hoặc học thử trong khoảng này." />}
      <div className="actions"><Link href="/teacher/schedule">Xem lịch dạy</Link><Link href="/teacher/classes">Lớp của tôi</Link>
        <Link href="/teacher/trials">Lịch học thử</Link><Link href="/teacher/profile">Hồ sơ của tôi</Link></div>
    </section>
  </>;
}

function SectionView({ section, dashboard }: { section: Section; dashboard: boolean }) {
  return <section className="report-section">
    <h2>{names[section.key]}</h2>
    {section.metrics.length > 0 && <dl className="report-cards">{section.metrics.map(metric => <div key={metric.key}>
      <dt>{names[metric.key]}</dt><dd className={metric.value === null ? undefined : 'kpi-value'}>{metric.value === null
        ? 'Chưa đủ dữ liệu' : count.format(metric.value) + (metric.key.endsWith('_rate') ? '%' : '')}</dd>
    </div>)}</dl>}
    {section.by_currency && (section.by_currency.length > 0 ? <div className="report-cards">
      {section.by_currency.map(row => <div key={row.currency}><h3>{row.currency}</h3><dl>
        <dt>Thực thu xác nhận trong kỳ</dt><dd>{formatMoney(row.collected, row.currency)}</dd>
        <dt>Công nợ tại thời điểm chốt</dt><dd>{formatMoney(row.outstanding, row.currency)}</dd>
        <dt>Đã phân bổ tại thời điểm chốt</dt><dd>{formatMoney(row.allocated, row.currency)}</dd>
        <dt>Thực thu chưa phân bổ</dt><dd>{formatMoney(row.unapplied, row.currency)}</dd>
        <dt>Hóa đơn quá hạn</dt><dd>{count.format(row.overdue)} hóa đơn</dd>
      </dl></div>)}
    </div> : <EmptyState title="Chưa có hóa đơn phát hành hoặc khoản thu xác nhận tại thời điểm chốt." />)}
    {!dashboard && section.charts.map(chart => <Bars key={chart.key} data={chart} />)}
    {!dashboard && section.queues.map(queue => <QueueView key={queue.key} queue={queue} />)}
    {dashboard && section.key !== 'identity' && <p><Link href={'/hub/reports?section=' + section.key}>Xem báo cáo {names[section.key].toLowerCase()}</Link></p>}
  </section>;
}

function HomeSummary({ data }: { data: Summary }) {
  const metrics = data.sections.flatMap(section => section.metrics);
  const priorities = ['active_students', 'active_classes', 'new_leads', 'upcoming_sessions', 'pending_followups', 'upcoming_trials'];
  const collected = data.sections.find(section => section.key === 'finance')?.by_currency ?? [];
  const summary = priorities.flatMap(key => metrics.filter(metric => key === metric.key && metric.value !== null))
    .slice(0, collected.length ? 3 : 4);
  if (!summary.length && !collected.length) return null;
  const icons = { active_students: 'people', active_classes: 'class', new_leads: 'leads',
    upcoming_sessions: 'calendar', pending_followups: 'person', upcoming_trials: 'calendar' } as const;
  const labels: Record<string, string> = { active_students: 'Học viên đang học', active_classes: 'Lớp đang hoạt động' };
  return <section className="dashboard-metrics" aria-label="Chỉ số chính">
    <dl className="report-cards">
      {summary.map(metric => <div key={metric.key}><dt><span className="metric-icon"><Icon name={icons[metric.key as keyof typeof icons]} /></span>
        {labels[metric.key] ?? names[metric.key]}</dt><dd className="kpi-value">{count.format(metric.value!)}</dd></div>)} 
      {collected.length > 0 && <div><dt><span className="metric-icon"><Icon name="money" /></span>Thực thu trong kỳ</dt>
        {collected.map(row => <dd key={row.currency} className="kpi-value">{formatMoney(row.collected, row.currency)}</dd>)}
      </div>}
    </dl>
  </section>;
}

export function Reporting({ role, dashboard = false, initialSection }: { role: string; dashboard?: boolean; initialSection?: string }) {
  const allowed = (sectionsByRole[role] ?? []).filter(key => dashboard || key !== 'identity');
  const section = initialSection && allowed.includes(initialSection) ? initialSection : allowed[0] ?? '';
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Summary>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [periodError, setPeriodError] = useState('');
  const [programs, setPrograms] = useState<{ id: string; name: string }[]>([]);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    if (!['admin', 'ceo', 'academic', 'admissions'].includes(role)) return;
    const abort = new AbortController();
    json<{ items: { id: string; name: string }[] }>('programs', { signal: abort.signal })
      .then(payload => { if (!abort.signal.aborted) { setPrograms(payload.items); setCatalogError(false); } })
      .catch(() => { if (!abort.signal.aborted) setCatalogError(true); });
    return () => abort.abort();
  }, [role, revision]);

  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams(query);
    if (!dashboard) params.set('section', section);
    json<Summary>((dashboard ? 'dashboard' : 'reports') + '?' + params, { signal: abort.signal }, 'v2')
      .then(payload => { if (!abort.signal.aborted) { setData(payload); setError(''); } })
      .catch(error => { if (!abort.signal.aborted) { setData(undefined); setError(error.message); } })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [dashboard, section, query, revision]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) if (value) params.set(key, String(value));
    const from = params.get('from');
    const to = params.get('to');
    const invalid = Boolean(from) !== Boolean(to) || (!!from && !!to && (to < from || Date.parse(to) - Date.parse(from) > 365 * 86400000));
    setPeriodError(invalid ? 'Chọn đủ hai ngày, với khoảng từ 1 đến 366 ngày.' : '');
    if (invalid) return;
    if (params.toString() !== query) { setLoading(true); setQuery(params.toString()); }
  }

  const visible = dashboard ? allowed : [section];
  const has = (key: string) => visible.includes(key);
  const identity = dashboard && role === 'admin';
  const teacher = dashboard && role === 'teacher';
  const business = dashboard && !teacher;
  const queues = data?.sections.flatMap(item => item.queues) ?? [];
  const calendarQueues = queues.filter(queue => queue.key === 'sessions' || queue.key === 'trials');
  const day = vietnamDay();
  const todayEvents = calendarQueues.flatMap(queue => queue.rows.filter(row => vietnamDay(row.at) === day)
    .map(row => ({ ...row, href: sources[queue.key] + row.id }))).sort((a, b) => a.at.localeCompare(b.at));
  const sidebarQueues = queues.map(queue => calendarQueues.includes(queue)
    ? { ...queue, rows: queue.rows.filter(row => vietnamDay(row.at) !== day) } : queue);
  const trend = data?.sections.flatMap(item => item.charts).find(chart => chart.key === 'student_trend');
  const filters = <FilterBar key={section} onSubmit={submit} actions={<Button type="submit">Áp dụng</Button>}>
    <Field label="Từ ngày (VN)" name="from" type="date" error={periodError} /><Field label="Đến hết ngày (VN)" name="to" type="date" error={periodError} />
    {programs.length > 0 && (has('admissions') || has('academics')) && <Select label="Chương trình" name="program_id" items={programs} />}
    {has('finance') && <Select label="Tiền tệ" name="currency" items={choices(['VND','USD'])} />}
    {!dashboard && has('admissions') && <>
      <Select label="Trạng thái Lead" name="lead_status" items={choices(['NEW','CONTACTED','TRIAL_SCHEDULED','TRIAL_ATTENDED','ENROLLED','LOST','NO_SHOW'])} />
      <Select label="Trạng thái buổi thử" name="trial_status" items={choices(['scheduled','completed','absent','cancelled'])} />
    </>}
    {!dashboard && has('academics') && <Select label="Trạng thái lớp" name="class_state" items={choices(['active','archived'])} />}
  </FilterBar>;
  return <PageContainer className={business ? 'reports productivity-home' : 'reports'}>
    {!dashboard && <PageHeader title="Báo cáo" />}
    {!dashboard && <nav className="section-nav" aria-label="Nhóm báo cáo">
      {allowed.map(key => <Link href={'/hub/reports?section=' + key}
        aria-current={key === section ? 'page' : undefined} key={key}>{names[key]}</Link>)}
    </nav>}
    {business ? <details className="dashboard-period">
      <summary>Bộ lọc báo cáo{data && ' · ' + data.from + ' – ' + data.to}</summary>
      {filters}
    </details> : !teacher && <div className="report-section">{filters}</div>}
    {catalogError && <p role="status">Chưa tải được bộ lọc chương trình.</p>}
    <ResultsRegion className="reports" loading={loading} compact={!!data}>
      {error && <ErrorState message={error} retry={() => { setLoading(true); setRevision(value => value + 1); }} />}
      {data && <>
        {identity && <p className="report-meta">Số liệu tài khoản tại {clock.format(new Date(data.cutoff))} (giờ Việt Nam).</p>}
        {!teacher && <p className="report-meta">
          Kỳ {data.from} – {data.to} · Chốt {clock.format(new Date(data.cutoff))} (giờ Việt Nam).
          Số liệu hiện tại và lịch sắp tới không giới hạn theo kỳ.
        </p>}
        {business && <>
          <div className="hub-dashboard">
            <div className="hub-dashboard-main">
              <HomeSummary data={data} />
              {trend && <StudentTrend data={trend} />}
              <div className="dashboard-day">
                <TaskSummary />
                {calendarQueues.length > 0 && <section className="panel dashboard-schedule">
                  <h2>Lịch hôm nay</h2>
                  {todayEvents.length ? <ul>{todayEvents.map(event => <li key={event.href}>
                    <time dateTime={event.at}>{vietnamTime(event.at)}</time><Link href={event.href}>{event.label}</Link>
                  </li>)}</ul> : <EmptyState title="Không còn buổi học hoặc học thử sắp tới hôm nay." />}
                </section>}
              </div>
            </div>
            <aside className="hub-dashboard-side" aria-label="Truy cập và theo dõi">
              <section className="panel dashboard-shortcuts">
                <h2>Truy cập nhanh</h2>
                <nav className="dashboard-quick-links" aria-label="Truy cập nhanh">
                  <Link href="/hub/tasks"><Icon name="enroll" />Công việc</Link>
                  {has('academics') && <><Link href="/hub/students"><Icon name="people" />Học viên</Link>
                    <Link href="/hub/schedule"><Icon name="calendar" />Lịch học</Link></>}
                  {has('admissions') && <Link href="/hub/leads"><Icon name="leads" />Hồ sơ tuyển sinh</Link>}
                  {has('finance') && <Link href="/hub/invoices"><Icon name="money" />Hóa đơn</Link>}
                </nav>
              </section>
              <section className="panel dashboard-queues"><h2>Việc cần xử lý</h2>
                {sidebarQueues.map(queue => <QueueView key={queue.key} queue={queue} />)}
              </section>
            </aside>
          </div>
        </>}
        {business && ['admin', 'ceo'].includes(role) && new URLSearchParams(query).has('program_id') && <p>Thực thu không lọc theo chương trình. <Link href="/hub/reports?section=finance">Mở báo cáo tài chính</Link></p>}
        {data.sections.filter(item => visible.includes(item.key)).map(item => teacher ? <TeacherOverview key={item.key} section={item} />
          : <SectionView key={item.key} section={item} dashboard={dashboard} />)}
      </>}
    </ResultsRegion>
  </PageContainer>;
}
