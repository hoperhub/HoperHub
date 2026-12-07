'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { RecordPicker } from '../people/record-picker';
import { PageContainer, Button, DataTable, EmptyState, ErrorState, FilterBar, FilterSheet, ResultsRegion, PageHeader, Pagination, StatusBadge } from '../workspace/ui';
import { ApiError, json } from '../workspace/api';
import { Action, Field, Select } from '../workspace/forms';
import { useListState } from '../workspace/list-state';
import { Agenda, vietnamDay, vietnamTime } from '../workspace/agenda';

const leadStatuses = { NEW: 'Mới', CONTACTED: 'Đã liên hệ', TRIAL_SCHEDULED: 'Đã đặt lịch',
  TRIAL_ATTENDED: 'Đã học thử', ENROLLED: 'Đã ghi danh', LOST: 'Đã đóng', NO_SHOW: 'Vắng mặt' };
const trialStatuses = { scheduled: 'Đã đặt', completed: 'Hoàn tất', absent: 'Vắng mặt', cancelled: 'Đã hủy' };
const sources = { WEBSITE: 'Website', MANUAL: 'Nhập nội bộ', REFERRAL: 'Giới thiệu', PHONE: 'Điện thoại', OTHER: 'Khác' };
const eventLabels: Record<string, string> = { 'lead.created': 'Tạo hồ sơ', 'lead.edited': 'Sửa hồ sơ', 'lead.assigned': 'Phân công',
  'lead.status': 'Đổi trạng thái', 'lead.consultation': 'Tư vấn', 'lead.follow_up': 'Lịch liên hệ', 'lead.people_linked': 'Đã liên kết học viên và người giám hộ',
  'lead.enrolled': 'Đã ghi danh và xếp lớp',
  'trial.scheduled': 'Đặt lịch', 'trial.reschedule': 'Đổi lịch', 'trial.complete': 'Hoàn tất buổi thử',
  'trial.mark_absent': 'Ghi nhận vắng', 'trial.cancel': 'Hủy lịch' };
type Lead = { id: string; reference: string; contact_name: string; channel: string; learner_name: string | null;
  program_id: string; owner_id: string | null; status: keyof typeof leadStatuses; source: keyof typeof sources;
  created_at: string; next_follow_up_at: string | null; conversion: string;
  history: { id: string; actor_id: string; actor_name: string; kind: string; created_at: string; note: string | null; from_status: keyof typeof leadStatuses | null; to_status: keyof typeof leadStatuses | null; details: unknown }[] };
type Trial = { id: string; teacher_id: string; teacher_name: string; lead_id?: string; starts: string; ends: string;
  status: keyof typeof trialStatuses; version: number; outcome?: string; feedback?: string };
type Page = { items: (Lead | Trial)[]; page: number; limit: number; total: number };
type Options = { programs: { id: string; label: string }[]; teachers: { id: string; name: string }[]; operators: { id: string; name: string }[] };

function date(value: string | null) {
  return value ? new Intl.DateTimeFormat('vi', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value)) : '—';
}

function local(value: string | null) {
  return value ? new Date(new Date(value).getTime() + 7 * 3600000).toISOString().slice(0, 16) : '';
}

const iso = (value: string) => new Date(value + ':00+07:00').toISOString();
const value = (data: FormData, key: string) => String(data.get(key) ?? '').trim();
const entries = (labels: Record<string, string>) => Object.entries(labels).map(([id, name]) => ({ id, name }));
const internalSources = entries(sources).filter(item => item.id !== 'WEBSITE');

function Note({ name = 'note', label = 'Ghi chú tư vấn', required, max = 2000 }: {
  name?: string; label?: string; required?: boolean; max?: number;
}) {
  return <label className="field">{label}<textarea name={name} required={required} maxLength={max} /></label>;
}

export function Crm({ kind, id, role, leadId }: { kind: 'leads' | 'trials'; id?: string; role: string; leadId?: string }) {
  const router = useRouter();
  const [payload, setPayload] = useState<Lead | Trial | Page>();
  const [clockTick, setClockTick] = useState(0);
  const [options, setOptions] = useState<Options>();
  const [optionError, setOptionError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const { query, setQuery, clear } = useListState(kind + ':' + (leadId ?? ''), !id, loading);
  const booking = useRef<{ body: string; key: string } | undefined>(undefined);
  const enrollment = useRef<{ body: string; key: string } | undefined>(undefined);
  const [classChoices, setClassChoices] = useState<{ id: string; name: string }[]>([]);
  const editable = ['admin', 'ceo', 'admissions'].includes(role);
  const root = role === 'teacher' ? '/teacher' : '/hub';
  const listing = root + '/' + kind;
  const listParams = new URLSearchParams(query);
  if (leadId) listParams.set('lead_id', leadId);
  const endpoint = kind + (id ? '/' + encodeURIComponent(id) : listParams.size ? '?' + listParams : '');

  useEffect(() => {
    const controller = new AbortController();
    json<Lead | Trial | Page>(endpoint, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) { setPayload(result); setError(''); setLoading(false); }
    }).catch(error => {
      if (!controller.signal.aborted) { setPayload(undefined); setError(error.message); setLoading(false); }
    });
    return () => controller.abort();
  }, [endpoint, revision]);

  useEffect(() => {
    if (!editable) return;
    const controller = new AbortController();
    json<Options>('admissions/options', { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) { setOptions(result); setOptionError(''); }
    }).catch(error => { if (!controller.signal.aborted) setOptionError(error.message); });
    return () => controller.abort();
  }, [editable, revision]);

  function refresh() {
    setLoading(true);
    setRevision(current => current + 1);
  }

  async function write<T>(path: string, method: 'POST' | 'PATCH', body: object, key?: string) {
    setNotice('');
    const { csrf_token } = await json<{ csrf_token: string }>('auth/csrf');
    const result = await json<T>(path, { method, body: JSON.stringify(body), headers: {
      'Content-Type': 'application/json', 'X-CSRF-Token': csrf_token, ...(key ? { 'Idempotency-Key': key } : {}),
    } });
    setNotice('Đã lưu thay đổi.');
    refresh();
    return result;
  }

  function filters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, entry] of new FormData(event.currentTarget)) {
      const text = String(entry).trim();
      if (text) params.set(key, key === 'from' || key === 'to' ? iso(text) : text);
    }
    setFilterSeed(params);
    if (params.toString() !== query) { setLoading(true); setQuery(params.toString()); }
  }

  function goPage(page: number) {
    const params = new URLSearchParams(query);
    params.set('page', String(page));
    setLoading(true);
    setQuery(params.toString());
  }

  const programItems = (options?.programs ?? []).map(item => ({ id: item.id, name: item.label }));
  const heading = kind === 'leads' ? id ? 'Chi tiết hồ sơ' : 'Hồ sơ tuyển sinh'
    : id ? 'Chi tiết buổi học thử' : 'Lịch học thử';
  const program = payload && 'reference' in payload && payload.status === 'TRIAL_ATTENDED' ? payload.program_id : undefined;
  useEffect(() => {
    if (!program) return;
    const controller = new AbortController();
    json<{ items: { id: string; name: string }[] }>('classes?state=active&limit=100&program_id=' + program,
      { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setClassChoices(result.items);
    }).catch(() => { if (!controller.signal.aborted) setClassChoices([]); });
    return () => controller.abort();
  }, [program, revision]);

  function leadFields(lead?: Lead) {
    const selectedProgram = programItems.find(item => item.id === lead?.program_id);
    const choices = !lead || selectedProgram ? programItems : [...programItems, { id: lead.program_id, name: 'Chương trình hiện tại' }];
    return <div className="crm-fields">
      <Field label="Tên người liên hệ" name="contact" initial={lead?.contact_name} required maxLength={120} />
      <Field label="Email hoặc số điện thoại" name="channel" initial={lead?.channel} required maxLength={254} />
      <Field label="Tên học viên (không bắt buộc)" name="learner" initial={lead?.learner_name ?? ''} maxLength={120} />
      <Select label="Chương trình" name="program_id" items={choices} initial={lead?.program_id} empty="Chọn chương trình" required />
    </div>;
  }

  function scheduleFields(trial?: Trial) {
    return <div className="crm-fields">
      <Select label="Giáo viên" name="teacher_id" items={options?.teachers ?? []} initial={trial?.teacher_id} empty="Chọn giáo viên" required />
      <Field label="Bắt đầu (giờ Việt Nam)" name="starts" type="datetime-local" initial={local(trial?.starts ?? null)} required />
      <Field label="Kết thúc (giờ Việt Nam)" name="ends" type="datetime-local" initial={local(trial?.ends ?? null)} required />
    </div>;
  }

  function schedule(data: FormData) {
    const starts = value(data, 'starts');
    const ends = value(data, 'ends');
    if (ends <= starts) {
      const message = 'Giờ kết thúc phải sau giờ bắt đầu.';
      throw new ApiError(message, 400, 'INVALID_TRIAL_SLOT', { ends: message });
    }
    return { teacher_id: value(data, 'teacher_id'), starts: iso(starts), ends: iso(ends) };
  }

  function leadDetail(lead: Lead) {
    const terminal = lead.status === 'LOST' || lead.status === 'ENROLLED';
    return <>
      <section>
        <h2>Thông tin hồ sơ</h2>
        <dl><dt>Mã hồ sơ</dt><dd>{lead.reference}</dd><dt>Trạng thái</dt><dd><StatusBadge value={lead.status}>{leadStatuses[lead.status]}</StatusBadge></dd>
          <dt>Nguồn</dt><dd>{sources[lead.source]}</dd><dt>Liên hệ</dt><dd>{lead.contact_name} · {lead.channel}</dd>
          <dt>Phụ trách</dt><dd>{options?.operators.find(item => item.id === lead.owner_id)?.name ?? (lead.owner_id ? 'Đã phân công' : 'Chưa phân công')}</dd>
          <dt>Hẹn liên hệ</dt><dd>{date(lead.next_follow_up_at)}</dd></dl>
        {lead.conversion === 'PENDING_ENROLLMENT' && <p role="status">Đã liên kết hồ sơ. Chọn lớp để hoàn tất ghi danh.</p>}
        <Link href={'/hub/trials?lead_id=' + lead.id}>Xem các lịch thử của hồ sơ</Link>
      </section>
      {editable && !terminal && <section key={revision}>
        <h2>Thao tác hồ sơ</h2>
        {['READY_FOR_PEOPLE', 'PENDING_ENROLLMENT'].includes(lead.conversion) && <Action primary title="Ghi danh vào lớp" submitLabel="Ghi danh vào lớp" submit={async fields => {
          const student = value(fields, 'student_id');
          const guardian = value(fields, 'guardian_id');
          const studentName = value(fields, 'student_name');
          const guardianName = value(fields, 'guardian_name');
          const day = value(fields, 'starts');
          const body = { class_id: value(fields, 'class_id'), ...(day && { starts: day }),
            ...(lead.conversion === 'READY_FOR_PEOPLE' && {
              ...(student && { student_id: student }), ...(guardian && { guardian_id: guardian }),
              ...(!student && studentName && { student_name: studentName }),
              ...(!guardian && guardianName && { guardian_name: guardianName }),
              relationship: value(fields, 'relationship') || 'Người giám hộ',
            }),
          };
          const serialized = JSON.stringify(body);
          if (enrollment.current?.body !== serialized) enrollment.current = { body: serialized, key: crypto.randomUUID() };
          const result = await write<{ id: string }>(endpoint + '/convert', 'POST', body, enrollment.current.key);
          enrollment.current = undefined;
          router.push('/hub/enrollments/' + result.id);
        }}>
          <Select label="Lớp" name="class_id" items={classChoices} required empty="Chọn lớp cùng chương trình" />
          <Field label="Ngày có hiệu lực (mặc định hôm nay)" name="starts" type="date" />
          {lead.conversion === 'READY_FOR_PEOPLE' && <><RecordPicker kind="students" name="student_id" label="Học viên có sẵn" />
          <Field label="Hoặc tên học viên mới" name="student_name" maxLength={120} />
          <RecordPicker kind="guardians" name="guardian_id" label="Người giám hộ có sẵn" />
          <Field label="Hoặc tên người giám hộ mới (mặc định lấy từ Lead)" name="guardian_name" maxLength={160} />
          <Field label="Quan hệ với học viên" name="relationship" maxLength={48} /></>}
        </Action>}
        {options && ['CONTACTED', 'NO_SHOW'].includes(lead.status) && <Action primary title="Đặt lịch thử" submitLabel="Đặt lịch thử" submit={async fields => {
          const body = { lead_id: lead.id, ...schedule(fields) };
          const serialized = JSON.stringify(body);
          if (booking.current?.body !== serialized) booking.current = { body: serialized, key: crypto.randomUUID() };
          const trial = await write<{ id: string }>('trials', 'POST', body, booking.current.key);
          booking.current = undefined;
          router.push('/hub/trials/' + trial.id);
        }}>{scheduleFields()}</Action>}
        {options && <Action title="Sửa hồ sơ" submit={async fields => { await write(endpoint, 'PATCH', {
          contact: value(fields, 'contact'), channel: value(fields, 'channel'),
          learner: value(fields, 'learner') || null, program_id: value(fields, 'program_id'),
        }); }}>{leadFields(lead)}</Action>}
        {['admin', 'ceo'].includes(role) && options && <Action title="Phân công" submit={async fields => {
          await write(endpoint, 'PATCH', { assigned: value(fields, 'assigned') || null });
        }}><Select name="assigned" label="Nhân viên tuyển sinh" items={options.operators} initial={lead.owner_id ?? ''} empty="Chưa phân công" /></Action>}
        <Action title="Ghi tư vấn" submit={async fields => { await write(endpoint, 'PATCH', { note: value(fields, 'note') }); }}><Note required /></Action>
        {['NEW', 'NO_SHOW'].includes(lead.status) && <Action title="Xác nhận đã liên hệ" submit={async fields => {
          await write(endpoint, 'PATCH', { status: 'CONTACTED', note: value(fields, 'note') });
        }}><Note required /></Action>}
        <Action title="Hẹn liên hệ tiếp theo" submit={async fields => {
          const next = value(fields, 'next');
          await write(endpoint, 'PATCH', { next_follow_up_at: next ? iso(next) : null });
        }}><Field label="Ngày giờ (để trống để bỏ hẹn)" name="next" type="datetime-local" initial={local(lead.next_follow_up_at)} /></Action>
        {lead.status !== 'TRIAL_SCHEDULED' && <Action title="Đóng hồ sơ" submitLabel="Xác nhận đóng hồ sơ" danger submit={async fields => {
          await write(endpoint, 'PATCH', { close: value(fields, 'close') });
        }}><Note name="close" label="Lý do đóng" max={240} required /></Action>}
      </section>}
      <section><h2>Lịch sử gần đây</h2>
        <ul className="crm-list">
          {lead.history.map(event => <li key={event.id} className="crm-row">
            <div>{eventLabels[event.kind] ?? event.kind}<small>{date(event.created_at)}</small></div>
            <div>{event.from_status && leadStatuses[event.from_status]}{event.from_status && event.to_status && ' → '}{event.to_status && leadStatuses[event.to_status]}</div>
            <div>{event.note}</div>
            <small title={event.actor_id}>Người thực hiện: {event.actor_name}</small>
          </li>)}
          {lead.source === 'WEBSITE' && <li className="crm-row"><div>Tiếp nhận từ website<small>{date(lead.created_at)}</small></div><div>{leadStatuses.NEW}</div></li>}
        </ul>
      </section>
    </>;
  }

  const startsAt = payload && 'starts' in payload ? Date.parse(payload.starts) : undefined;
  useEffect(() => {
    if (startsAt === undefined || startsAt <= Date.now()) return;
    const timer = window.setTimeout(() => setClockTick(tick => tick + 1), Math.min(startsAt - Date.now() + 100, 86_400_000));
    return () => window.clearTimeout(timer);
  }, [startsAt, clockTick]);

  function trialDetail(trial: Trial) {
    const hasStarted = Date.parse(trial.starts) <= Date.now();
    return <>
      <section><h2>Thông tin buổi học thử</h2><StatusBadge value={trial.status}>{trialStatuses[trial.status]}</StatusBadge>
        <dl><dt>Giáo viên</dt><dd>{trial.teacher_name}</dd><dt>Giờ bắt đầu / kết thúc</dt><dd>{date(trial.starts)} – {date(trial.ends)}</dd>
          {trial.outcome && <><dt>Kết quả</dt><dd>{trial.outcome}</dd></>}
          {trial.feedback && <><dt>Phản hồi</dt><dd>{trial.feedback}</dd></>}</dl>
        {editable && trial.lead_id && <Link href={'/hub/leads/' + trial.lead_id}>Về hồ sơ tuyển sinh</Link>}
      </section>
      {editable && trial.status === 'scheduled' && <section key={revision}>
        <h2>Thao tác lịch thử</h2>
        {(['complete', 'mark_absent', 'cancel'] as const).map((action, index) => (hasStarted || action === 'cancel') &&
          <Action key={action} primary={action === 'complete'} danger={action === 'cancel'} submitLabel={action === 'cancel' ? 'Xác nhận hủy lịch' : 'Lưu kết quả'} title={['Ghi tham dự và kết quả', 'Ghi vắng mặt', 'Hủy lịch'][index]} submit={async fields => {
            const outcome = value(fields, 'outcome');
            const feedback = value(fields, 'feedback');
            await write(endpoint, 'PATCH', { version: trial.version, action, ...(outcome && { outcome }), ...(feedback && { feedback }) });
          }}>{action === 'cancel' && <p>Hủy buổi học thử của {trial.teacher_name} lúc {date(trial.starts)}.</p>}<Note name="outcome" label={action === 'cancel' ? 'Lý do' : 'Kết quả'} required={action === 'complete'} />
            <Note name="feedback" label="Phản hồi (không bắt buộc)" /></Action>)}
        {options && <Action title="Đổi lịch" submit={async fields => {
          await write(endpoint, 'PATCH', { action: 'reschedule', version: trial.version, ...schedule(fields) });
        }}>{scheduleFields(trial)}</Action>}
      </section>}
    </>;
  }

  const page = payload && 'items' in payload ? payload : undefined;
  const lead = payload && 'reference' in payload ? payload : undefined;
  const selected = new URLSearchParams(query);
  const filtered = [...selected.keys()].some(key => key !== 'page');
  const clearFilters = () => { if (query) { setLoading(true); clear(); } };
  const [filterSeed, setFilterSeed] = useState(() => new URLSearchParams(query));
  const [filterVersion, setFilterVersion] = useState(0);
  function resetFilters() {
    setFilterVersion(previous => previous + 1); setFilterSeed(new URLSearchParams()); clearFilters(); }
  const leads = (page?.items ?? []).filter((item): item is Lead => 'reference' in item);
  const trials = (page?.items ?? []).filter((item): item is Trial => !('reference' in item));
  const filtersPanel = <>
    {leadId && <p>Lịch của hồ sơ đã chọn. <Link href={listing}>Xem tất cả</Link></p>}
    <FilterBar key={filterVersion} onSubmit={filters}
      actions={<><Button type="submit">Lọc</Button><Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button></>}>
      {kind === 'leads' && <>
        <Field label="Tìm theo tên hoặc mã" name="q" initial={filterSeed.get('q') ?? undefined} maxLength={120} />
        <Select label="Nguồn" name="source" initial={filterSeed.get('source') ?? undefined} items={entries(sources)} />
        <Select label="Chương trình" name="program_id" initial={filterSeed.get('program_id') ?? undefined} items={programItems} />
        {['admin', 'ceo'].includes(role) && <Select label="Phụ trách" name="owner_id" initial={filterSeed.get('owner_id') ?? undefined} items={options?.operators ?? []} />}
      </>}
      {kind === 'trials' && editable && <Select label="Giáo viên" name="teacher_id" initial={filterSeed.get('teacher_id') ?? undefined} items={options?.teachers ?? []} />}
      <Select label="Trạng thái" name="status" initial={filterSeed.get('status') ?? undefined} items={entries(kind === 'leads' ? leadStatuses : trialStatuses)} />
      <Field label="Từ giờ (VN)" name="from" type="datetime-local" initial={local(filterSeed.get('from'))} />
      <Field label="Đến trước giờ (VN)" name="to" type="datetime-local" initial={local(filterSeed.get('to'))} />
    </FilterBar>
  </>;
  return <PageContainer className="crm">
    <PageHeader title={lead?.learner_name || lead?.contact_name || heading}
      description={lead ? lead.reference : kind === 'trials' ? 'Giờ Việt Nam' : undefined}
      actions={id ? <Link href={listing}>Quay lại danh sách</Link> : undefined} />
    {notice && <p role="status">{notice}</p>}
    {optionError && <ErrorState message={'Chưa tải được danh mục thao tác. ' + optionError} retry={refresh} />}
    {!id && kind === 'leads' && editable && options && <section><Action primary title="Tạo hồ sơ tuyển sinh" submitLabel="Tạo hồ sơ" submit={async fields => {
      const learner = value(fields, 'learner');
      const result = await write<{ id: string }>('leads', 'POST', {
        contact: value(fields, 'contact'), channel: value(fields, 'channel'), program_id: value(fields, 'program_id'),
        source: value(fields, 'source') || 'MANUAL', ...(learner && { learner }),
      });
      router.push('/hub/leads/' + result.id);
    }}>{leadFields()}<Select label="Nguồn" name="source" items={internalSources} initial="MANUAL" empty="Nhập nội bộ" /></Action></section>}
    {!id && (kind === 'trials' ? <FilterSheet title="Bộ lọc lịch học thử">{filtersPanel}</FilterSheet> : <section aria-label="Bộ lọc">{filtersPanel}</section>)}
    <ResultsRegion className="crm" loading={loading} compact={!!payload}>
      {error && <ErrorState message={error} retry={refresh} action={id && <Link href={listing}>Về danh sách</Link>} />}
      {page && <section>
        {leads.length > 0 && <DataTable label="Hồ sơ tuyển sinh" rows={leads} columns={[
          { label: 'Người liên hệ', render: item => <><Link href={listing + '/' + item.id}>{item.contact_name}</Link><small className="cell-meta">{item.reference}{item.learner_name ? ' · ' + item.learner_name : ''}</small></> },
          { label: 'Chương trình', render: item => programItems.find(program => program.id === item.program_id)?.name ?? '—' },
          { label: 'Trạng thái', render: item => <StatusBadge value={item.status}>{leadStatuses[item.status]}</StatusBadge> },
          { label: 'Phụ trách', render: item => options?.operators.find(operator => operator.id === item.owner_id)?.name ?? (item.owner_id ? 'Đã phân công' : 'Chưa phân công') },
          { label: 'Hẹn liên hệ', render: item => date(item.next_follow_up_at) },
        ]} />}
        {trials.length > 0 && <Agenda rows={trials.map(item => ({
          id: item.id, day: vietnamDay(item.starts), time: vietnamTime(item.starts) + '–' + vietnamTime(item.ends),
          title: item.teacher_name, href: listing + '/' + item.id, state: item.status, stateLabel: trialStatuses[item.status],
        }))} />}
        {page.items.length === 0 && <EmptyState title={filtered ? 'Không tìm thấy kết quả.' : kind === 'leads' ? 'Chưa có hồ sơ tuyển sinh.' : 'Chưa có buổi học thử.'}
          action={filtered && <Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button>} />}
        <Pagination {...page} busy={loading} onPage={goPage} />
      </section>}
      {payload && !('items' in payload) && ('reference' in payload ? leadDetail(payload) : trialDetail(payload))}
    </ResultsRegion>
  </PageContainer>;
}
