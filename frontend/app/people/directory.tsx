'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { json } from '../workspace/api';
import { Action, Field, Select } from '../workspace/forms';
import { RecordPicker } from './record-picker';
import { PageContainer, Button, DataTable, EmptyState, ErrorState, FilterBar, ResultsRegion, PageHeader, Pagination, StatusBadge, type Column } from '../workspace/ui';
import { useListState } from '../workspace/list-state';
import { DetailPanel, DetailTabs } from '../workspace/detail-panel';

export type DirectoryKind = 'students' | 'guardians' | 'teachers';
const labels = { students: 'Học viên', guardians: 'Người giám hộ', teachers: 'Giáo viên' };
const routes = { students: '/hub/students', guardians: '/hub/parents', teachers: '/hub/teachers' };
const states = [{ id: 'active', name: 'Đang hoạt động' }, { id: 'archived', name: 'Lưu trữ' }];
const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];
type Choice = { id: string; name: string };
interface Relationship {
  id: string;
  student_id: string;
  guardian_id: string;
  name: string;
  relationship: string;
  is_primary: number;
  verified_at: string | null;
  ended_at: string | null;
}
interface Profile {
  id: string;
  name: string;
  state: 'active' | 'archived';
  level_id?: string | null;
  level_name?: string | null;
  birth_date?: string | null;
  email?: string | null;
  phone?: string | null;
  user_id?: string | null;
  skills?: string[];
  relationships?: Relationship[];
}
interface Window {
  id: string;
  timezone: string;
  weekday: number;
  start_minute: number;
  end_minute: number;
  valid_from: string;
  valid_to: string | null;
}
type Page = { items: Profile[]; total: number; page: number; limit: number };
type Enrollment = { id: string; state: string; program_name: string; start_on: string; end_on: string | null };
const enrollmentStates: Record<string, string> = { active: 'Đang học', completed: 'Hoàn tất', withdrawn: 'Đã rút' };

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const time = (minutes: number) => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const minutes = (value: string) => {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(value)) throw new Error('Nhập giờ theo HH:MM, ví dụ 09:30.');
  const [hours, minute] = value.split(':').map(Number);
  return hours * 60 + minute;
};

function Availability({ items, write }: {
  items: Window[];
  write?: (method: 'PUT', path: string, body: object) => Promise<unknown>;
}) {
  const [rows, setRows] = useState([0]);
  const currentTimeZone = items.at(-1)?.timezone ?? 'Asia/Ho_Chi_Minh';
  return <section>
    <h2>Lịch rảnh</h2>
    {items.length ? <ul className="crm-list">{items.map(item =>
      <li className="crm-row" key={item.id}>
        <strong>{weekdays[item.weekday - 1]}</strong><span>{time(item.start_minute)} – {time(item.end_minute)}</span>
        <span>{item.valid_from}{item.valid_to && ' đến trước ' + item.valid_to}</span><small>{item.timezone}</small>
      </li>)}</ul> : <p>Chưa có lịch rảnh.</p>}
    {write && <Action title="Thay lịch rảnh từ ngày hiệu lực" submit={async form => {
      const effective = text(form, 'effective');
      const windows = rows.filter(row => text(form, 'start-' + row) || text(form, 'end-' + row)).map(row => ({
        weekday: Number(text(form, 'weekday-' + row)),
        start_minute: minutes(text(form, 'start-' + row)), end_minute: minutes(text(form, 'end-' + row)),
        valid_from: text(form, 'from-' + row) || effective, valid_to: text(form, 'to-' + row) || null,
      }));
      await write('PUT', '/availability', { effective_on: effective, timezone: text(form, 'timezone'), windows });
    }}>
      <p>Nhập tất cả khung giờ áp dụng kể từ ngày hiệu lực. Các khung giờ đã qua được giữ lại. Bỏ hết dòng nếu muốn xóa lịch từ ngày đó.</p>
      <div className="crm-fields">
        <Field label="Ngày hiệu lực" name="effective" type="date" initial={today()} required />
        <Field label="Múi giờ (IANA)" name="timezone" initial={currentTimeZone} maxLength={64} required />
      </div>
      {rows.map((row, index) => <div className="crm-fields" key={row}>
        <Select label={'Ngày trong tuần · ' + (index + 1)} name={'weekday-' + row} initial="1"
          items={weekdays.map((name, i) => ({ id: String(i + 1), name }))} empty="Chọn ngày" required />
        <Field label="Bắt đầu (HH:MM)" name={'start-' + row} maxLength={5} />
        <Field label="Kết thúc (HH:MM)" name={'end-' + row} maxLength={5} />
        <Field label="Từ ngày (tùy chọn)" name={'from-' + row} type="date" />
        <Field label="Đến trước ngày (tùy chọn)" name={'to-' + row} type="date" />
        <button type="button" onClick={() => setRows(current => current.filter(id => id !== row))}>Bỏ dòng {index + 1}</button>
      </div>)}
      <button type="button" disabled={rows.length >= 50} onClick={() => setRows(current => [...current, (current.at(-1) ?? -1) + 1])}>Thêm khung giờ</button>
    </Action>}
  </section>;
}

export function Directory({ kind, id, role, preview, onSaved, onSaving }: {
  kind: DirectoryKind; id?: string; role: string; preview?: boolean;
  onSaved?: () => void; onSaving?: (saving: boolean) => void;
}) {
  const router = useRouter();
  const canEdit = ['admin', 'ceo', kind === 'teachers' ? 'academic' : 'admissions'].includes(role);
  const canAvailability = kind === 'teachers' && role !== 'admissions';
  const base = role === 'teacher' ? '/teacher/profile' : routes[kind];
  const [enrollments, setEnrollments] = useState<{ items: Enrollment[]; total: number }>();
  const [extraError, setExtraError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState<Page | Profile>();
  const [choices, setChoices] = useState<Choice[]>([]);
  const [windows, setWindows] = useState<Window[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const { query, setQuery, clear } = useListState(base, !id, loading);
  const [filterSeed, setFilterSeed] = useState(() => new URLSearchParams(query));
  const [filterVersion, setFilterVersion] = useState(0);
  const [failure, setFailure] = useState('');
  const [selected, setSelected] = useState<Profile>();
  const [savingPreview, setSavingPreview] = useState(false);
  const dirty = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const listTitle = useRef<HTMLDivElement>(null);
  const isStudentList = kind === 'students' && !id;
  const api = kind + (id ? '/' + encodeURIComponent(id) : '');
  const request = api + (!id && query ? '?' + query : '');

  useEffect(() => {
    const controller = new AbortController();
    const init = { signal: controller.signal };
    async function load() {
      try {
        const data = await json<Page | Profile>(request, init);
        if (controller.signal.aborted) return;
        setResult(data);
        setFailure('');
        const tasks = [];
        if (id && canAvailability) tasks.push(json<{ items: Window[] }>(api + '/availability', init)
          .then(data => { if (!controller.signal.aborted) setWindows(data.items); }));
        if (canEdit && (kind === 'students' || kind === 'teachers')) {
          tasks.push(json<{ items: { id: string; name?: string; label?: string }[] }>(
            kind === 'students' ? 'levels' : 'people/teacher-accounts', init,
          ).then(data => { if (!controller.signal.aborted) setChoices(data.items.map(row => ({ id: row.id, name: row.name ?? row.label ?? row.id }))); }));
        }
        setExtraError('');
        if (id && kind === 'students') {
          tasks.push(json<{ items: Enrollment[]; total: number }>('enrollments?student_id=' + encodeURIComponent(id), init)
            .then(data => { if (!controller.signal.aborted) setEnrollments(data); })
            .catch(() => { if (!controller.signal.aborted) { setEnrollments(undefined); setExtraError('Chưa tải được ghi danh của học viên.'); } }));
        }
        await Promise.all(tasks);
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : 'Không thể tải dữ liệu.';
        setResult(undefined);
        setFailure(message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [api, request, kind, id, canEdit, canAvailability, revision]);

  function reload() { setLoading(true); setRevision(value => value + 1); }

  async function write<T>(method: 'POST' | 'PATCH' | 'PUT', path: string, body: object) {
    setNotice('');
    onSaving?.(true);
    try {
      const { csrf_token } = await json<{ csrf_token: string }>('auth/csrf');
      const result = await json<T>(api + path, { method, body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf_token } });
      setNotice('Đã lưu thay đổi.');
      onSaved?.();
      reload();
      return result;
    } finally {
      onSaving?.(false);
    }
  }

  function confirmDiscard() {
    return !dirty.current || window.confirm('Hồ sơ có thay đổi chưa lưu. Bỏ thay đổi?');
  }

  function openProfile(row: Profile, trigger?: HTMLElement) {
    if (selected?.id === row.id || savingPreview || !confirmDiscard()) return;
    dirty.current = false;
    if (trigger || !selected) returnFocus.current = trigger ?? (document.activeElement as HTMLElement);
    setSelected(row);
  }

  function closeProfile() {
    if (savingPreview || !confirmDiscard()) return;
    dirty.current = false;
    setSelected(undefined);
    requestAnimationFrame(() => {
      const trigger = returnFocus.current;
      if (trigger?.isConnected && trigger !== document.body) trigger.focus({ preventScroll: true });
      else listTitle.current?.focus({ preventScroll: true });
    });
  }

  useEffect(() => {
    if (!selected) return;
    function warn(event: BeforeUnloadEvent) {
      if (dirty.current || savingPreview) event.preventDefault();
    }
    function guardLink(event: MouseEvent) {
      if (!(event.target instanceof Element) || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.dataset.studentPreview || link.target || link.origin !== location.origin) return;
      if (link.pathname === location.pathname && link.search === location.search) return;
      if (savingPreview || !confirmDiscard()) {
        event.preventDefault();
        return;
      }
      dirty.current = false;
    }
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guardLink, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guardLink, true);
    };
  }, [selected, savingPreview]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ['q', 'state']) if (text(form, key)) params.set(key, text(form, key));
    setFilterSeed(params);
    if (params.toString() !== query) { setLoading(true); setQuery(params.toString()); }
  }

  function changeStudentState(state: string) {
    const params = new URLSearchParams(query);
    params.delete('page');
    if (state) params.set('state', state);
    else params.delete('state');
    setFilterSeed(params);
    setFilterVersion(value => value + 1);
    if (params.toString() !== query) { setLoading(true); setQuery(params.toString()); }
  }

  function move(page: number) {
    const params = new URLSearchParams(query);
    params.set('page', String(page));
    setLoading(true);
    setQuery(params.toString());
  }

  function editor(profile?: Profile) {
    const linked = kind === 'students' ? profile?.level_id : profile?.user_id;
    const items = linked && !choices.some(row => row.id === linked)
      ? [...choices, { id: linked, name: profile?.level_name ?? 'Đang liên kết' }] : choices;
    return <Action primary={!profile} title={profile ? 'Sửa hồ sơ' : 'Tạo ' + labels[kind].toLowerCase()} submit={async form => {
      const body = { name: text(form, 'name'), state: text(form, 'state') || 'active',
        ...(kind === 'students' && { birth_date: text(form, 'birth_date') || null, level_id: text(form, 'level_id') || null }),
        ...(kind === 'guardians' && { email: text(form, 'email') || null, phone: text(form, 'phone') || null }),
        ...(kind === 'teachers' && { skills: text(form, 'skills').split(',').map(value => value.trim()).filter(Boolean),
          ...((text(form, 'user_id') || null) !== (profile?.user_id ?? null) && { user_id: text(form, 'user_id') || null }) }),
      };
      const saved = await write<Profile>(profile ? 'PATCH' : 'POST', '', body);
      if (!profile) router.push(base + '/' + saved.id);
    }}>
      <div className="crm-fields">
        <Field label="Tên" name="name" initial={profile?.name} required maxLength={160} />
        <Select label="Trạng thái" name="state" items={states} initial={profile?.state ?? 'active'} />
        {kind === 'students' && <>
          <Field label="Ngày sinh (tùy chọn)" name="birth_date" type="date" max={today()} initial={profile?.birth_date ?? ''} />
          <Select label="Trình độ" name="level_id" items={items} initial={linked ?? ''} empty="Chưa xếp trình độ" />
        </>}
        {kind === 'guardians' && <>
          <Field label="Email" name="email" type="email" initial={profile?.email ?? ''} maxLength={254} />
          <Field label="Điện thoại" name="phone" type="tel" initial={profile?.phone ?? ''} maxLength={32} />
        </>}
        {kind === 'teachers' && <>
          <Select label="Tài khoản giáo viên" name="user_id" items={items} initial={linked ?? ''} empty="Chưa liên kết" />
          <Field label="Kỹ năng (cách nhau bằng dấu phẩy)" name="skills" initial={profile?.skills?.join(', ')} maxLength={1200} />
        </>}
      </div>
    </Action>;
  }

  function relationships(profile: Profile) {
    const student = kind === 'students';
    return <section>
      <h2>{student ? labels.guardians : labels.students}</h2>
      {!profile.relationships?.length && <p>Chưa có liên kết trong phạm vi của bạn.</p>}
      <ul className="crm-list">{profile.relationships?.map(link => {
        const path = '/guardians/' + link.guardian_id;
        return <li className="crm-row" key={link.id}>
          <Link href={student ? routes.guardians + '/' + link.guardian_id : routes.students + '/' + link.student_id}>{link.name}</Link>
          <span>{link.relationship}{link.is_primary ? ' · Liên hệ chính' : ''}</span>
          <span>{link.ended_at ? 'Đã kết thúc' : link.verified_at ? 'Đã xác minh' : 'Chưa xác minh'}</span>
          {student && canEdit && !link.ended_at && <div>
            {profile.state === 'active' && <Action title="Cập nhật quan hệ" submit={async form => {
              await write('PATCH', path, { is_primary: form.has('primary'), verified: form.has('verified') });
            }}>
              <label><input type="checkbox" name="primary" defaultChecked={Boolean(link.is_primary)} /> Liên hệ chính</label>
              <label><input type="checkbox" name="verified" defaultChecked={Boolean(link.verified_at)} /> Đã xác minh</label>
            </Action>}
            <Action title="Kết thúc liên kết" danger submitLabel="Xác nhận kết thúc" submit={async form => {
              await write('POST', path + '/end', { reason: text(form, 'reason') });
            }}><p>Kết thúc liên kết giữa {profile.name} và {link.name}.</p><Field label="Lý do" name="reason" maxLength={240} required /></Action>
          </div>}
        </li>;
      })}</ul>
      {student && canEdit && profile.state === 'active' && <Action title="Liên kết người giám hộ" submit={async form => {
        await write('POST', '/guardians', {
          guardian_id: text(form, 'guardian'), relationship: text(form, 'relationship'), is_primary: form.has('primary'),
        });
      }}>
        <RecordPicker kind="guardians" name="guardian" label="Người giám hộ" required />
        <Field label="Quan hệ" name="relationship" maxLength={48} required />
        <label><input type="checkbox" name="primary" /> Đặt làm liên hệ chính</label>
      </Action>}
    </section>;
  }

  function renderProfile(profile: Profile) {
    const information = <section key={revision}>
      <h2>{kind === 'students' ? 'Thông tin cá nhân' : 'Thông tin hồ sơ'}</h2>
      <dl>
        {preview && <><dt>Mã hồ sơ</dt><dd>{profile.id}</dd></>}
        {kind === 'students' && <><dt>Trình độ</dt><dd>{profile.level_name ?? 'Chưa xếp trình độ'}</dd></>}
        {profile.birth_date && <><dt>Ngày sinh</dt><dd>{profile.birth_date}</dd></>}
        {kind === 'guardians' && <><dt>Email</dt><dd>{profile.email ?? '—'}</dd><dt>Điện thoại</dt><dd>{profile.phone ?? '—'}</dd></>}
        {profile.skills && <><dt>Kỹ năng</dt><dd>{profile.skills.join(', ') || '—'}</dd></>}
        {profile.user_id !== undefined && <><dt>Tài khoản</dt><dd>{profile.user_id ? 'Đã liên kết' : 'Chưa liên kết'}</dd></>}
      </dl>
      {canEdit && editor(profile)}
    </section>;
    const enrollment = kind === 'students' ? <section>
      <h2>Ghi danh</h2>
      {extraError ? <ErrorState message={extraError} retry={reload} /> : enrollments?.items.length
        ? <><DataTable label="Ghi danh của học viên" rows={enrollments.items} columns={[
          { label: 'Chương trình', render: row => <Link href={'/hub/enrollments/' + row.id}>{row.program_name}</Link> },
          { label: 'Hiệu lực', render: row => row.start_on + (row.end_on ? ' đến trước ' + row.end_on : '') },
          { label: 'Trạng thái', render: row => <StatusBadge value={row.state}>{enrollmentStates[row.state]}</StatusBadge> },
        ]} /><p>{enrollments.total} lượt ghi danh trong phạm vi của bạn.</p></>
        : <EmptyState title="Chưa có ghi danh trong phạm vi của bạn." />}
    </section> : null;
    const related = profile.relationships ? relationships(profile) : null;
    if (preview) {
      const sections = [{ key: 'information', label: 'Hồ sơ', content: information }];
      if (enrollment) sections.push({ key: 'enrollments', label: 'Ghi danh', content: enrollment });
      if (related) sections.push({ key: 'guardians', label: 'Người giám hộ', content: related });
      return <DetailTabs sections={sections} />;
    }
    return <>
      {information}
      {enrollment}
      {related}
      {canAvailability && <Availability key={revision} items={windows} write={canEdit && profile.state === 'active' ? write : undefined} />}
    </>;
  }

  const profile = result && !('items' in result) ? result : undefined;
  const page = result && 'items' in result ? result : undefined;
  const columns: Column<Profile>[] = [
    { label: 'Tên', render: row => <Link href={base + '/' + row.id} data-student-preview={isStudentList ? 'true' : undefined}
      aria-current={selected?.id === row.id ? 'true' : undefined} onClick={isStudentList ? event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openProfile(row, event.currentTarget);
      } : undefined}>{isStudentList && <span className="student-initials" aria-hidden="true">{row.name.trim().split(/\s+/).slice(-2)
        .map(word => Array.from(word)[0]).join('').toLocaleUpperCase('vi')}</span>}{row.name}</Link> },
    { label: 'Trạng thái', render: row => <StatusBadge value={row.state}>{states.find(state => state.id === row.state)?.name}</StatusBadge> },
  ];
  if (kind === 'students') columns.splice(1, 0, { label: 'Trình độ', render: row => row.level_name
    ? <StatusBadge value="scheduled">{row.level_name}</StatusBadge> : 'Chưa xếp trình độ' });
  if (kind === 'guardians') columns.push({ label: 'Liên hệ', render: row => <>{row.email && <span className="cell-meta">{row.email}</span>}{row.phone ?? (!row.email && '—')}</> });
  function resetFilters() {
    setFilterVersion(previous => previous + 1); setFilterSeed(new URLSearchParams()); if (query) { setLoading(true); clear(); } }
  const filtered = [...new URLSearchParams(query).keys()].some(key => key !== 'page');
  const selectedIndex = page?.items.findIndex(row => row.id === selected?.id) ?? -1;
  const previous = selectedIndex > 0 ? page?.items[selectedIndex - 1] : undefined;
  const next = selectedIndex >= 0 ? page?.items[selectedIndex + 1] : undefined;
  return <div className={isStudentList ? 'student-split' : undefined}>
    <PageContainer className={'crm people' + (isStudentList || preview ? ' student-pilot' : '')}>
    <div ref={listTitle} tabIndex={isStudentList ? -1 : undefined}>
    <PageHeader title={profile?.name ?? (preview ? 'Hồ sơ học viên' : role === 'teacher' ? 'Hồ sơ của tôi' : labels[kind])}
      titleLevel={preview ? 2 : 1}
      description={profile ? labels[kind] : isStudentList ? 'Danh sách học viên và thông tin học tập' : undefined}
      actions={<>{id && !preview && <Link href={base}>Quay lại danh sách</Link>}
        {kind === 'students' && profile && <Link href={'/hub/tasks?student=' + profile.id}>Tạo công việc</Link>}</>}
      badge={profile ? <StatusBadge value={profile.state}>{states.find(item => item.id === profile.state)?.name}</StatusBadge>
        : isStudentList && page && <span className="workspace-count">{page.total}</span>} />
    </div>
    {!id && canEdit && !failure && <div className="list-create">{editor()}</div>}
    {!id && role !== 'teacher' && <section className="list-filters" aria-label="Bộ lọc"><FilterBar key={filterVersion} onSubmit={filter} compact={isStudentList}
      actions={<><Button type="submit">Tìm kiếm</Button><Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button></>}>
      <Field label={kind === 'guardians' ? 'Tìm tên, email hoặc điện thoại' : 'Tìm theo tên'} name="q" maxLength={120} initial={filterSeed.get('q') ?? undefined} />
      <Select label="Trạng thái" name="state" items={states} initial={filterSeed.get('state') ?? undefined} />
    </FilterBar></section>}
    {isStudentList && <div className="student-status-options" role="group" aria-label="Lọc nhanh trạng thái học viên">
      {[{ id: '', name: 'Tất cả' }, ...states].map(state => <Button key={state.id} variant="ghost"
        aria-pressed={(new URLSearchParams(query).get('state') ?? '') === state.id}
        onClick={() => changeStudentState(state.id)}>{state.name}</Button>)}
    </div>}
    {notice && <p role="status">{notice}</p>}
    <ResultsRegion className="crm" loading={loading} compact={!!result}>
      {failure && <ErrorState message={failure} retry={reload} action={id && <Link href={base}>Về danh sách</Link>} />}
      {page && <section>
        {page.items.length ? <DataTable label={labels[kind]} rows={page.items} columns={columns} currentId={selected?.id}
          onRowActivate={isStudentList ? openProfile : undefined} />
          : <EmptyState title={filtered ? 'Không tìm thấy kết quả.' : 'Chưa có hồ sơ.'}
            action={filtered && <Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button>} />}
        <Pagination {...page} busy={loading} onPage={move} />
      </section>}
      {!loading && profile && renderProfile(profile)}
    </ResultsRegion>
    </PageContainer>
    {selected && <DetailPanel label="Hồ sơ học viên" href={base + '/' + selected.id}
      close={closeProfile} busy={savingPreview} previous={previous && (() => openProfile(previous))}
      next={next && (() => openProfile(next))}>
      <div className="detail-panel-content" onChange={event => {
        if (event.target instanceof HTMLElement && event.target.closest('form')) dirty.current = true;
      }}>
        <Directory key={selected.id} kind="students" id={selected.id} role={role} preview
          onSaving={setSavingPreview} onSaved={() => { dirty.current = false; reload(); }} />
      </div>
    </DetailPanel>}
  </div>;
}
