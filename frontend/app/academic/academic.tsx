'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, json } from '../workspace/api';
import { Action, Field, Select } from '../workspace/forms';
import { Agenda, dayLabel, shiftDay, vietnamDay, type AgendaRow } from '../workspace/agenda';
import { PageContainer, Button, DataTable, EmptyState, ErrorState, FilterBar, ResultsRegion, PageHeader, Pagination, StatusBadge, type Column } from '../workspace/ui';
import { useListState } from '../workspace/list-state';
import { RecordPicker } from '../people/record-picker';

export type Area = 'catalog' | 'classes' | 'enrollments' | 'schedule';
type Choice = { id: string; name: string };
type Person = { student_id: string; name: string };
type Row = { id: string; name?: string; state: string; program_id?: string; program_name?: string; level_name?: string;
  class_id?: string; class_name?: string; teacher_name?: string; starts?: string; ends?: string; capacity?: number;
  version?: number; writable?: boolean; roster?: Person[]; attendance?: { student_id: string; status: string }[]; note?: string;
  student_name?: string; start_on?: string; end_on?: string; assignments?: { id: string; name: string; from_on: string; to_on: string }[];
  memberships?: { id: string; class_id: string; class_name: string; from_on: string; to_on: string }[] };
type Catalog = Choice & { code: string; state: string; name_en?: string; program_id?: string; label?: string };
type Page = { items: Row[]; total: number; page: number; limit: number };
type History = { id: string; action: string; created_at: string }[];
const titles = { catalog: 'Chương trình và trình độ', classes: 'Lớp học', enrollments: 'Ghi danh', schedule: 'Lịch học' };
const stateText: Record<string, string> = { active: 'Đang hoạt động', archived: 'Lưu trữ', retired: 'Ngừng sử dụng',
  scheduled: 'Đã đặt', cancelled: 'Đã hủy', completed: 'Hoàn tất', withdrawn: 'Đã rút' };
const statuses = [{ id: 'PRESENT', name: 'Có mặt' }, { id: 'ABSENT', name: 'Vắng mặt' }, { id: 'LATE', name: 'Đến muộn' }, { id: 'EXCUSED', name: 'Có phép' }];
const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'].map((name, i) => ({ id: String(i + 1), name }));
const value = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
const today = vietnamDay;
const showTime = (time?: string) => time?.replace('T', ' ') ?? '—';

export function Academic({ area, id, role, initialQuery = '' }: { area: Area; id?: string; role: string; initialQuery?: string }) {
  const router = useRouter();
  const manage = ['admin', 'ceo', 'academic'].includes(role);
  const root = role === 'teacher' ? '/teacher' : '/hub';
  const base = root + '/' + area;
  const endpoint = area === 'schedule' ? 'sessions' : area;
  const [result, setResult] = useState<Page | Row>();
  const [programs, setPrograms] = useState<Catalog[]>([]);
  const [levels, setLevels] = useState<Catalog[]>([]);
  const [teachers, setTeachers] = useState<Choice[]>([]);
  const [classes, setClasses] = useState<Row[]>([]);
  const [history, setHistory] = useState<History>([]);
  const [loading, setLoading] = useState(true);
  const { query, setQuery, clear } = useListState(base, !id, loading, initialQuery);
  const [filterSeed, setFilterSeed] = useState(() => new URLSearchParams(query));
  const [filterVersion, setFilterVersion] = useState(0);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, string>>({});
  const [attendanceConflict, setAttendanceConflict] = useState(false);
  const [attendanceReviewed, setAttendanceReviewed] = useState(false);
  const [error, setError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [program, setProgram] = useState('');
  const [ruleCount, setRuleCount] = useState(3);
  const [custom, setCustom] = useState(false);
  const retries = useRef(new Map<string, string>());

  useEffect(() => {
    const abort = new AbortController();
    const init = { signal: abort.signal };
    async function load() {
      try {
        const data = area === 'catalog' ? undefined : await json<Page | Row>(
          endpoint + (id ? '/' + encodeURIComponent(id) : query ? '?' + query : ''), init);
        if (abort.signal.aborted) return;
        setResult(data);
        if (role !== 'teacher' && (area === 'catalog' || area === 'classes')) {
          const [p, l] = await Promise.all([
            json<{ items: Catalog[] }>('programs', init), json<{ items: Catalog[] }>('catalog/levels', init),
          ]);
          if (!abort.signal.aborted) { setPrograms(p.items); setLevels(l.items); }
        }
        if (manage && ((id && area === 'classes') || area === 'schedule')) {
          const rows = await json<{ items: Choice[] }>('teachers?state=active&limit=100', init);
          if (!abort.signal.aborted) setTeachers(rows.items);
        }
        if (area === 'enrollments' || (manage && area === 'schedule' && !id)) {
          const rows = await json<Page>('classes?state=active&limit=100', init);
          if (!abort.signal.aborted) setClasses(rows.items);
        }
        if (manage && area === 'schedule' && id) {
          const rows = await json<{ items: History }>('sessions/' + id + '/history', init);
          if (!abort.signal.aborted) setHistory(rows.items);
        }
        if (!abort.signal.aborted) setError('');
      } catch (error) {
        if (!abort.signal.aborted) {
          setError(error instanceof Error ? error.message : 'Không thể tải dữ liệu.');
          if (!id || !(error instanceof ApiError) || [401, 403, 404].includes(error.status)) {
            setResult(undefined);
            setAttendanceDraft({});
            setAttendanceConflict(false);
            setAttendanceReviewed(false);
          }
        }
      } finally { if (!abort.signal.aborted) setLoading(false); }
    }
    void load();
    return () => abort.abort();
  }, [area, endpoint, id, manage, query, revision, role]);

  function reload() { setLoading(true); setRevision(value => value + 1); }
  async function write<T>(path: string, body: object, method = 'POST', keyed = false) {
    setSessionNotice('');
    const { csrf_token } = await json<{ csrf_token: string }>('auth/csrf');
    const serialized = JSON.stringify(body);
    const request = path + ':' + serialized;
    if (keyed && !retries.current.has(request)) retries.current.set(request, crypto.randomUUID());
    const data = await json<T>(path, { method, body: serialized, headers: {
      'Content-Type': 'application/json', 'X-CSRF-Token': csrf_token,
      ...(keyed && { 'Idempotency-Key': retries.current.get(request)! }),
    } });
    retries.current.delete(request);
    setSessionNotice('Đã lưu thay đổi.');
    reload();
    return data;
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ['q', 'state', 'program_id', 'from', 'days', 'class_id', 'teacher_id', 'incomplete']) {
      if (value(form, key)) params.set(key, value(form, key));
    }
    setFilterSeed(params);
    if (params.toString() !== query) { setQuery(params.toString()); setLoading(true); }
  }
  function page(next: number) {
    const params = new URLSearchParams(query);
    params.set('page', String(next));
    setQuery(params.toString());
    setLoading(true);
  }
  const activePrograms = programs.filter(item => item.state === 'active');
  const flags = [{ id: 'active', name: 'Đang hoạt động' }, { id: 'archived', name: 'Lưu trữ' }];
  const classChoices = (programId?: string) => classes.filter(item => !programId || item.program_id === programId)
    .map(item => ({ id: item.id, name: item.name ?? item.id }));

  function catalog() {
    return <>
      <section><h2>Chương trình</h2>
        {manage && <Action title="Thêm chương trình" submit={async form => {
          const english = value(form, 'en');
          await write('programs', { name: value(form, 'name'), code: value(form, 'code'), ...(english && { name_en: english }) });
        }}><Field label="Tên" name="name" required maxLength={160} />
          <Field label="Tên tiếng Anh" name="en" maxLength={160} /><Field label="Mã (chữ thường, số hoặc gạch ngang)" name="code" maxLength={48} required /></Action>}
        {!programs.length && <p>Chưa có chương trình.</p>}
        <ul className="crm-list">{programs.map(item => <li className="crm-row" key={item.id}><strong>{item.name}</strong><span>{item.code}</span>
          <span>{stateText[item.state]}</span>{manage && catalogEdit(item, 'programs')}</li>)}</ul>
      </section>
      <section><h2>Trình độ</h2>
        {manage && <Action title="Thêm trình độ" submit={async form => {
          await write('levels', { name: value(form, 'name'), code: value(form, 'code'), program_id: value(form, 'program_id') });
        }}><Field label="Tên" name="name" required maxLength={160} />
          <Field label="Mã" name="code" maxLength={48} required />
          <Select label="Chương trình" name="program_id" items={activePrograms} empty="Chọn chương trình" required /></Action>}
        {!levels.length && <p>Chưa có trình độ.</p>}
        <ul className="crm-list">{levels.map(item => <li className="crm-row" key={item.id}><strong>{item.label}</strong>
          <span>{programs.find(program => program.id === item.program_id)?.name}</span><span>{stateText[item.state]}</span>
          {manage && catalogEdit(item, 'levels')}</li>)}</ul>
      </section>
    </>;
  }
  function catalogEdit(row: Catalog, path: string) {
    return <Action title="Sửa" submit={async form => {
      await write(path + '/' + row.id, { name: value(form, 'name'), state: value(form, 'state') }, 'PATCH');
    }}><Field label="Tên" name="name" initial={row.label ?? row.name} required maxLength={160} />
      <Select label="Trạng thái" name="state" initial={row.state} required
        items={[{ id: 'active', name: 'Đang hoạt động' }, { id: 'retired', name: 'Ngừng sử dụng' }]} /></Action>;
  }
  function createClass() {
    return <Action primary title="Tạo lớp" submitLabel="Tạo lớp" submit={async form => {
      const kind = value(form, 'kind');
      const data = await write<{ id: string }>('classes', { name: value(form, 'name'), program: value(form, 'program'),
        level_id: value(form, 'level') || null, kind, capacity: kind === 'ONE_TO_ONE' ? 1 : Number(value(form, 'capacity')) });
      router.push(base + '/' + data.id);
    }}><div className="crm-fields">
      <Field label="Tên lớp" name="name" required maxLength={160} />
      <label className="field">Chương trình<select name="program" value={program} onChange={event => setProgram(event.target.value)} required>
        <option value="">Chọn chương trình</option>{activePrograms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <Select key={program} label="Trình độ" name="level" empty="Không chọn" items={levels.filter(item => item.program_id === program && item.state === 'active')
        .map(item => ({ id: item.id, name: item.label ?? item.code }))} />
      <Select label="Hình thức" name="kind" initial="GROUP" required items={[{ id: 'GROUP', name: 'Lớp nhóm' }, { id: 'ONE_TO_ONE', name: '1:1' }]} />
      <Field label="Sức chứa lớp nhóm" name="capacity" type="number" min={1} step={1} initial="8" required />
    </div></Action>;
  }
  function enroll(classId?: string) {
    return <Action title="Ghi danh học viên" submit={async form => {
      const data = await write<{ id: string }>('enrollments', { class_id: classId ?? value(form, 'class_id'),
        student_id: value(form, 'student_id'), starts: value(form, 'starts') }, 'POST', true);
      router.push('/hub/enrollments/' + data.id);
    }}><RecordPicker kind="students" name="student_id" label="Học viên" required />
      {!classId && <Select label="Lớp" name="class_id" items={classChoices()} required empty="Chọn lớp" />}
      <Field label="Ngày hiệu lực" name="starts" type="date" initial={today()} required /></Action>;
  }
  function createSession() {
    return <Action primary title="Tạo buổi học" submitLabel="Tạo buổi học" submit={async form => {
      const starts = value(form, 'starts');
      const ends = value(form, 'ends');
      if (ends <= starts) {
        const message = 'Giờ kết thúc phải sau giờ bắt đầu.';
        throw new ApiError(message, 400, 'INVALID_SLOT', { ends: message });
      }
      const data = await write<{ id: string; sessions: string[] }>('sessions', {
        class_id: value(form, 'class_id'), starts, ends,
      }, 'POST', true);
      router.push(base + '/' + data.sessions[0]);
    }}>
      <div className="crm-fields">
        <Select label="Lớp" name="class_id" items={classChoices()} required empty="Chọn lớp" />
        <Field label="Bắt đầu (giờ Việt Nam)" name="starts" type="datetime-local" required />
        <Field label="Kết thúc (giờ Việt Nam)" name="ends" type="datetime-local" required />
      </div>
    </Action>;
  }
  function generate(classId?: string) {
    return <Action title="Sinh lịch hàng tuần" submit={async form => {
      const rules = custom ? Array.from({ length: ruleCount }, (_, index) => ({
        weekday: Number(value(form, 'week-' + index)), time: value(form, 'time-' + index),
        duration_minutes: Number(value(form, 'duration-' + index)),
      })) : undefined;
      await write('class-schedules', { class_id: classId ?? value(form, 'class_id'),
        starts_on: value(form, 'starts'), weeks: Number(value(form, 'weeks')), ...(rules && { rules }) }, 'POST', true);
      if (classId) router.push('/hub/schedule');
    }}>
      {!classId && <Select label="Lớp" name="class_id" items={classChoices()} required empty="Chọn lớp" />}
      <div className="crm-fields"><Field label="Bắt đầu từ ngày" name="starts" type="date" initial={today()} required />
        <Field label="Số tuần (1–12)" name="weeks" type="number" min={1} max={12} initial="1" required /></div>
      <label><input type="checkbox" checked={custom} onChange={event => setCustom(event.target.checked)} /> Tùy chỉnh (mặc định thứ 2, 4, 6 · 18:00 · 60 phút)</label>
      {custom && <>
        {Array.from({ length: ruleCount }, (_, index) => <div key={index} className="crm-fields">
          <Select name={'week-' + index} label={'Ngày · ' + (index + 1)} items={weekdays} required initial={String([1, 3, 5][index] ?? 1)} />
          <Field label="Giờ Việt Nam" name={'time-' + index} type="time" initial="18:00" required />
          <Field label="Thời lượng (phút)" name={'duration-' + index} type="number" initial="60" required />
        </div>)}
        <div className="crm-actions"><button type="button" disabled={ruleCount >= 21} onClick={() => setRuleCount(count => count + 1)}>Thêm khung giờ</button>
          <button type="button" disabled={ruleCount <= 1} onClick={() => setRuleCount(count => count - 1)}>Bỏ khung giờ cuối</button></div>
      </>}
    </Action>;
  }
  function classDetail(row: Row) {
    return <>
      <section><h2>Thông tin lớp</h2><p>{row.program_name}{row.level_name && ' · ' + row.level_name} · {row.capacity} chỗ</p>
        {manage && <Action title="Sửa lớp" submit={async form => {
          await write('classes/' + row.id, { name: value(form, 'name'), capacity: Number(value(form, 'capacity')), state: value(form, 'state') }, 'PATCH');
        }}><Field label="Tên lớp" name="name" initial={row.name} required maxLength={160} />
          <Field label="Sức chứa" name="capacity" type="number" min={1} step={1} initial={String(row.capacity)} required />
          <Select label="Trạng thái" name="state" items={flags} initial={row.state} required /></Action>}
        {row.state === 'active' && role !== 'teacher' && enroll(row.id)}
        {row.state === 'active' && manage && generate(row.id)}
        {manage && <Link href={'/hub/schedule?class_id=' + row.id}>Xem lịch lớp</Link>}
      </section>
      <section><h2>Danh sách học viên hôm nay</h2>
        {row.roster?.length ? <ul>{row.roster.map(person => <li key={person.student_id}>
          {role === 'teacher' ? person.name : <Link href={'/hub/students/' + person.student_id}>{person.name}</Link>}
        </li>)}</ul> : <EmptyState title="Chưa có học viên trong phạm vi của bạn." />}
      </section>
      {manage && <section><h2>Phân công giáo viên</h2>
        {row.state === 'active' && <Action title="Phân công từ ngày" submit={async form => {
          await write('classes/' + row.id + '/assignments', { teacher_id: value(form, 'teacher_id'), starts: value(form, 'starts') }, 'POST', true);
        }}><Select label="Giáo viên" name="teacher_id" items={teachers} required empty="Chọn giáo viên" />
          <Field label="Ngày hiệu lực" name="starts" type="date" initial={today()} required /></Action>}
        {row.assignments?.length ? <ul>{row.assignments.map(item => <li key={item.id}>{item.name} · {item.from_on}{item.to_on && ' đến trước ' + item.to_on}</li>)}</ul> : <p>Chưa phân công.</p>}
      </section>}
    </>;
  }
  function enrollmentDetail(row: Row) {
    return <section><h2>{row.student_name}</h2><p>{row.start_on} · {stateText[row.state]}</p>
      <h3>Lịch sử xếp lớp</h3>
      {row.memberships?.length ? <ul>{row.memberships.map(item => <li key={item.id}>
        <Link href={'/hub/classes/' + item.class_id}>{item.class_name}</Link> · {item.from_on}{item.to_on && ' đến trước ' + item.to_on}
      </li>)}</ul> : <p>Chưa xếp lớp.</p>}
      {row.state === 'active' && <Action title="Chuyển lớp" submit={async form => {
        await write('enrollments/' + row.id + '/place', { class_id: value(form, 'class_id'), starts: value(form, 'starts') }, 'POST', true);
      }}><Select label="Lớp mới" name="class_id" items={classChoices(row.program_id)} required empty="Chọn lớp" />
        <Field label="Ngày hiệu lực" name="starts" type="date" initial={today()} required /></Action>}
      {manage && row.state === 'active' && <Action title="Kết thúc ghi danh" submit={async form => {
        await write('enrollments/' + row.id + '/end', { ends: value(form, 'ends'), state: value(form, 'state'), reason: value(form, 'reason') });
      }}><Field label="Ngày kết thúc (không bao gồm)" name="ends" type="date" required />
        <Select label="Trạng thái" name="state" required items={[{ id: 'completed', name: 'Hoàn tất' }, { id: 'withdrawn', name: 'Đã rút' }]} />
        <Field label="Lý do" name="reason" maxLength={240} required />
      </Action>}
    </section>;
  }
  function sessionDetail(row: Row) {
    const path = 'sessions/' + row.id;
    const marks = new Map(row.attendance?.map(mark => [mark.student_id, mark.status]));
    const roster = row.roster ?? [];
    const recorded = roster.filter(person => marks.has(person.student_id)).length;
    const change = (action: string, title: string, time = false, substitute = false) =>
      <Action title={title} danger={action === 'cancel'} submitLabel={action === 'cancel' ? 'Xác nhận hủy buổi' : 'Lưu'} submit={async form => {
        await write(path + '/reschedule', { version: row.version, action, reason: value(form, 'reason'),
          ...(time && { starts: value(form, 'starts'), ends: value(form, 'ends') }),
          ...(substitute && { teacher_id: value(form, 'teacher_id') }),
        }, 'POST', true);
      }}>{action === 'cancel' && <p>Hủy buổi {row.class_name} lúc {showTime(row.starts)}.</p>}
        <Field label="Lý do" name="reason" maxLength={240} required />
        {time && <><Field label="Bắt đầu (VN)" name="starts" type="datetime-local" initial={row.starts} required />
          <Field label="Kết thúc (VN)" name="ends" type="datetime-local" initial={row.ends} required /></>}
        {substitute && <Select label="Giáo viên dạy thay" name="teacher_id" items={teachers} required empty="Chọn giáo viên" />}
      </Action>;
    return <>
      <section><h2>Thông tin buổi học</h2><p>{showTime(row.starts)} – {row.ends?.slice(11) ?? '—'} (giờ Việt Nam) · {row.teacher_name}</p>
        {manage && row.state === 'scheduled' && <>
          {change('reschedule', 'Đổi lịch', true)}{change('substitute', 'Phân công dạy thay', false, true)}
          {change('cancel', 'Hủy buổi')}{change('complete', 'Đánh dấu hoàn tất')}
        </>}
        {manage && row.state === 'cancelled' && <Action title="Tạo buổi học bù" submit={async form => {
          const data = await write<{ id: string }>(path + '/makeup', { starts: value(form, 'starts'), ends: value(form, 'ends') }, 'POST', true);
          router.push(base + '/' + data.id);
        }}><Field label="Bắt đầu (VN)" name="starts" type="datetime-local" required /><Field label="Kết thúc (VN)" name="ends" type="datetime-local" required /></Action>}
      </section>
      <section><h2>Điểm danh</h2>
        <p>{recorded} đã ghi · {roster.length - recorded} chưa ghi</p>
        {roster.length === 0 && <EmptyState title="Không có học viên trong danh sách buổi này." />}
        {attendanceConflict && <div className="error-state">
          <p role="alert">{attendanceReviewed ? 'Đã tải dữ liệu mới. Hãy đối chiếu bản nháp với điểm danh hiện tại trước khi lưu.'
            : 'Điểm danh có thể đã thay đổi. Tải dữ liệu mới trước khi lưu lại.'}</p>
          {!attendanceReviewed && <Button variant="secondary" disabled={loading} onClick={() => {
            setAttendanceReviewed(true);
            reload();
          }}>Tải lại điểm danh</Button>}
        </div>}
        {row.writable && roster.length > 0 ? <Action title="Cập nhật điểm danh" submitLabel="Lưu điểm danh" reset={false} open
          blocked={loading || (attendanceConflict && !attendanceReviewed)} feedbackVersion={row.version}
          submit={async () => {
            if (loading || (attendanceConflict && !attendanceReviewed)) throw new Error('Tải lại điểm danh trước khi lưu.');
            try {
              const entries = roster.map(person => ({
                student_id: person.student_id,
                status: attendanceDraft[person.student_id] ?? marks.get(person.student_id) ?? '',
              })).filter(entry => entry.status);
              await write(path + '/attendance', { version: row.version, entries }, 'PUT');
              setAttendanceDraft({});
              setAttendanceReviewed(false);
              setAttendanceConflict(false);
              setSessionNotice('Đã lưu điểm danh.');
            } catch (error) {
              if (error instanceof ApiError && [401, 403, 404].includes(error.status)) {
                setAttendanceDraft({});
                reload();
              } else if (!(error instanceof ApiError) || error.status === 409 || error.status >= 500) {
                setAttendanceConflict(true);
                setAttendanceReviewed(false);
              }
              throw error;
            }
          }}>
          <div className="attendance-roster">{roster.map(person => {
            const latest = marks.get(person.student_id) ?? '';
            const draft = attendanceDraft[person.student_id];
            return <label key={person.student_id} className="field">
              {person.name}
              {attendanceReviewed && draft !== undefined && draft !== latest && <small>Dữ liệu mới: {statuses.find(mark => mark.id === latest)?.name ?? 'Chưa ghi'}</small>}
              <select name={person.student_id} value={draft ?? latest} onChange={event => {
                const status = event.currentTarget.value;
                setAttendanceDraft(previous => ({ ...previous, [person.student_id]: status }));
              }}>
                <option value="">Chưa ghi</option>
                {statuses.map(status => <option key={status.id} value={status.id}>{status.name}</option>)}
              </select>
            </label>;
          })}</div>
        </Action> : <>
          {roster.length > 0 && <p>Điểm danh chỉ đọc cho buổi này.</p>}
          <ul className="agenda-list">{roster.map(person => <li key={person.student_id} className="agenda-entry">
            {person.name} <StatusBadge value={marks.get(person.student_id) ?? ''}>
              {statuses.find(mark => mark.id === marks.get(person.student_id))?.name ?? 'Chưa ghi'}
            </StatusBadge>
          </li>)}</ul>
        </>}
      </section>
      <section><h2>Ghi chú buổi học</h2><p>{row.note || 'Chưa có ghi chú.'}</p>
        {row.writable && <Action title="Sửa ghi chú" submitLabel="Lưu ghi chú" submit={async form => {
          setSessionNotice('');
          await write(path + '/lesson-log', { version: row.version, note: value(form, 'note') }, 'PUT');
          setSessionNotice('Đã lưu ghi chú.');
        }}><label className="field">Nội dung<textarea name="note" defaultValue={row.note} maxLength={8000} required /></label></Action>}
      </section>
      {manage && <section><h2>Nhật ký</h2><ul>{history.map(item => <li key={item.id}>{item.action} · {new Date(item.created_at).toLocaleString('vi', {timeZone:'Asia/Ho_Chi_Minh'})}</li>)}</ul></section>}
    </>;
  }

  const list = result && 'items' in result ? result : undefined;
  const detail = result && !('items' in result) ? result : undefined;
  const selected = new URLSearchParams(query);
  const from = selected.get('from') ?? today();
  const days = Number(selected.get('days') ?? 7);
  const schedule = area === 'schedule' && !id;
  const agenda: AgendaRow[] = schedule ? (list?.items ?? []).flatMap(row => row.starts && row.ends ? [{
    id: row.id, day: row.starts.slice(0, 10), time: row.starts.slice(11) + '–' + row.ends.slice(11), title: row.class_name ?? 'Buổi học',
    href: base + '/' + row.id, detail: role === 'teacher' ? undefined : row.teacher_name, state: row.state, stateLabel: stateText[row.state],
  }] : []) : [];
  const columns: Column<Row>[] = [
    { label: area === 'enrollments' ? 'Học viên' : 'Tên lớp', render: row => <Link href={base + '/' + row.id}>{row.name ?? row.student_name}</Link> },
    { label: 'Chương trình', render: row => row.program_name ?? '—' },
    { label: 'Trạng thái', render: row => <StatusBadge value={row.state}>{stateText[row.state]}</StatusBadge> },
    ...(area === 'classes' ? [
      { label: 'Trình độ', render: (row: Row) => row.level_name ?? '—' },
      { label: 'Sức chứa', render: (row: Row) => row.capacity === undefined ? '—' : row.capacity + ' chỗ', numeric: true },
    ] : [{ label: 'Ngày hiệu lực', render: (row: Row) => row.start_on ?? '—' }]),
  ];
  function jump(date: string) {
    const params = new URLSearchParams(query);
    params.delete('page'); params.set('from', date); params.set('days', String(days));
    setFilterVersion(previous => previous + 1);
    setFilterSeed(params);
    setFilterSeed(params);
    if (params.toString() !== query) { setQuery(params.toString()); setLoading(true); }
  }
  function resetFilters() {
    setFilterVersion(previous => previous + 1);
    setFilterSeed(new URLSearchParams(initialQuery));
    if (query !== initialQuery) { setLoading(true); clear(); }
  }
  const title = detail?.class_name ?? detail?.name ?? detail?.student_name ?? (role === 'teacher' ? area === 'schedule' ? 'Lịch dạy' : 'Lớp của tôi' : titles[area]);
  return <PageContainer className="crm people">
    <PageHeader title={title} description={area === 'schedule' ? 'Giờ Việt Nam' : undefined}
      actions={id && <Link href={base}>Quay lại danh sách</Link>}
      badge={detail && <StatusBadge value={detail.state}>{stateText[detail.state]}</StatusBadge>} />
    {sessionNotice && <p role="status">{sessionNotice}</p>}
    {!id && ((manage && (area === 'classes' || area === 'schedule')) || area === 'enrollments') && !error && !loading &&
      <section>{area === 'classes' ? createClass() : area === 'schedule' ? <>{createSession()}{generate()}</> : enroll()}</section>}
    {schedule && <div className="crm-actions schedule-navigation">
      <Button variant="secondary" onClick={() => jump(shiftDay(from, -days))}>Trước</Button>
      <Button variant="secondary" onClick={() => jump(today())}>Hôm nay</Button>
      <Button variant="secondary" onClick={() => jump(shiftDay(from, days))}>Sau</Button>
      <span>{dayLabel(from)}{days > 1 ? ' – ' + dayLabel(shiftDay(from, days - 1)) : ''}</span>
    </div>}
    {!id && area !== 'catalog' && area !== 'enrollments' && <section aria-label="Bộ lọc"><FilterBar key={filterVersion} onSubmit={search}
      actions={<><Button type="submit">Lọc</Button><Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button></>}>
      {area === 'classes' ? <>
        <Field label="Tìm tên lớp" name="q" maxLength={120} initial={filterSeed.get('q') ?? undefined} />
        {role !== 'teacher' && <Select label="Chương trình" name="program_id" items={programs} initial={filterSeed.get('program_id') ?? undefined} />}
        <Select label="Trạng thái" name="state" items={flags} initial={filterSeed.get('state') ?? undefined} />
      </> : <>
        <Field label="Từ ngày (VN)" name="from" type="date" initial={filterSeed.get('from') ?? today()} required />
        <Field label="Số ngày (1–31)" name="days" type="number" min={1} max={31} initial={filterSeed.get('days') ?? '7'} required />
        {manage && <Select label="Lớp" name="class_id" items={classChoices()} initial={filterSeed.get('class_id') ?? undefined} />}
        {manage && <Select label="Giáo viên" name="teacher_id" items={teachers} initial={filterSeed.get('teacher_id') ?? undefined} />}
        <label className="schedule-checkbox"><input type="checkbox" name="incomplete" value="true" defaultChecked={filterSeed.get('incomplete') === 'true'} /> Chỉ buổi chưa hoàn tất</label>
      </>}
    </FilterBar></section>}
    <ResultsRegion className="crm" loading={loading} compact={!!result}>
      {error && <ErrorState message={error} retry={reload} action={id && <Link href={base}>Về danh sách</Link>} />}
      {!error && area === 'catalog' && !loading && catalog()}
      {list && <section>
        {schedule ? <>
          <h2>Lịch theo ngày</h2>
          {agenda.length ? <Agenda rows={agenda} /> : <EmptyState title="Không có buổi học trong khoảng đã chọn." />}
          {days === 7 && agenda.length > 0 && list.total <= list.limit && <details className="week-grid">
            <summary>Xem lưới 7 ngày</summary>
            <ol>{Array.from({ length: 7 }, (_, index) => {
              const day = shiftDay(from, index);
              return <li key={day}><strong>{day.slice(8)}/{day.slice(5, 7)}</strong>
                {agenda.filter(row => row.day === day).map(row => <div className="week-event" key={row.id}>
                  <Link href={row.href}>{row.title}</Link><small>{row.time}</small>
                  <StatusBadge value={row.state ?? ''}>{row.stateLabel}</StatusBadge>
                </div>)}</li>;
            })}</ol>
          </details>}
        </> : list.items.length ? <DataTable label={titles[area]} rows={list.items} columns={columns} />
          : <EmptyState title={query ? 'Không tìm thấy kết quả.' : 'Chưa có bản ghi trong phạm vi của bạn.'}
            action={query && <Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button>} />}
        <Pagination {...list} busy={loading} onPage={page} />
      </section>}
      {detail && !error && (area === 'schedule' ? sessionDetail(detail) : !loading &&
        <div className="crm" key={revision}>{area === 'classes' ? classDetail(detail) : enrollmentDetail(detail)}</div>)}
    </ResultsRegion>
  </PageContainer>;
}
