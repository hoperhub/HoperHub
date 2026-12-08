'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { json } from '../workspace/api';
import { DetailPanel, DetailTabs } from '../workspace/detail-panel';
import { Action, Field, Select } from '../workspace/forms';
import { Button, EmptyState, ErrorState, FilterBar, LoadingState, PageContainer, PageHeader, Pagination, ResultsRegion, StatusBadge } from '../workspace/ui';

const base = '/hub/tasks';
const statuses = { todo: 'Cần làm', in_progress: 'Đang làm', done: 'Hoàn tất' };
type Status = keyof typeof statuses;
type Option = { id: string; name: string };
type Values = { assignee_id: string; status: Status; due_on: string | null };
type Task = Values & { id: string; title: string; assignee_name: string; version: number };
type History = { id: number; actor_name: string; assignee_name: string; created_at: string; before_values: Values | null; after_values: Values };
type Detail = Task & { student_id: string | null; has_student: boolean; can_assign: boolean; history: History[] };
type Result = { items: Task[]; page: number; limit: number; total: number; today: string };
const statusOptions = Object.entries(statuses).map(([id, name]) => ({ id, name }));
const dues = [
  { id: 'overdue', name: 'Quá hạn' }, { id: 'today', name: 'Hôm nay' },
  { id: 'upcoming', name: 'Sắp tới' }, { id: 'none', name: 'Chưa đặt hạn' },
];
const dateLabel = (date: string) => date.split('-').reverse().join('/');
const badge = (status: Status) =>
  <StatusBadge value={status === 'done' ? 'completed' : status === 'in_progress' ? 'scheduled' : status}>{statuses[status]}</StatusBadge>;

function useResource<T>(path: string, revision = 0) {
  const key = path + ':' + revision;
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    json<T>(path, { signal: controller.signal }).then(
      data => { if (!controller.signal.aborted) setState({ key, data }); },
      error => { if (!controller.signal.aborted) setState({ key, error: error.message }); },
    );
    return () => controller.abort();
  }, [key, path]);
  const current = state?.key === key ? state : undefined;
  return { data: current?.data, error: current?.error, loading: !current };
}

async function write(method: 'POST' | 'PATCH', path: string, body: object) {
  const { csrf_token } = await json<{ csrf_token: string }>('auth/csrf');
  return json<{ id: string }>(path, {
    method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf_token }, body: JSON.stringify(body),
  });
}

function Assignees({ student, task }: { student?: string; task?: Task }) {
  const [revision, refresh] = useState(0);
  const { data, error } = useResource<Option[]>('tasks/assignees' + (student ? '?student_id=' + student : ''), revision);
  if (error) return <ErrorState message={error} retry={() => refresh(value => value + 1)} />;
  if (!data) return <LoadingState compact />;
  const options = task && !data.some(item => item.id === task.assignee_id)
    ? [...data, { id: task.assignee_id, name: task.assignee_name }] : data;
  return <Select label="Người phụ trách" name="assignee_id" items={options}
    initial={task?.assignee_id} required empty="Chọn người phụ trách" />;
}

function DueField({ initial }: { initial?: string }) {
  return <Field label="Hạn xử lý" name="due_on" type="date" initial={initial} min="1000-01-01" max="9999-12-31" />;
}

function Create({ student, expanded, saved }: { student?: string; expanded: boolean; saved: (id: string) => void }) {
  return <Action title="Tạo công việc" primary open={expanded ? true : undefined} submitLabel="Tạo công việc" submit={async form => {
    const assignee = form.get('assignee_id');
    if (!assignee) throw new Error('Chọn người phụ trách khả dụng.');
    const response = await write('POST', 'tasks', {
      title: String(form.get('title')).trim(), assignee_id: assignee, due_on: form.get('due_on') || null,
      ...(student ? { student_id: student } : {}),
    });
    saved(response.id);
  }}>
    {student && <Link href={'/hub/students/' + student}>Hồ sơ học viên liên quan</Link>}
    <Field label="Tiêu đề" name="title" required maxLength={160} />
    <Assignees student={student} />
    <DueField />
  </Action>;
}

const historyDate = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

function HistoryEntry({ entry }: { entry: History }) {
  const { before_values: before, after_values: after } = entry;
  return <li>
    <strong>{entry.actor_name}</strong> · {historyDate.format(new Date(entry.created_at))}
    <ul>
      {!before && <li>Tạo công việc</li>}
      {before?.assignee_id !== after.assignee_id && <li>Người phụ trách: {entry.assignee_name}</li>}
      {before?.status !== after.status && <li>Trạng thái: {statuses[after.status]}</li>}
      {before?.due_on !== after.due_on && <li>Hạn xử lý: {after.due_on ? dateLabel(after.due_on) : 'Chưa đặt hạn'}</li>}
    </ul>
  </li>;
}

function TaskEditor({ id, onSaved }: { id: string; onSaved?: () => void }) {
  const [revision, refresh] = useState(0);
  const [notice, setNotice] = useState('');
  const { data: task, error } = useResource<Detail>('tasks/' + id, revision);
  const reload = () => refresh(value => value + 1);
  return <section className="task-editor">
    <p role="status">{notice}</p>
    {error ? <ErrorState message={error} retry={reload} /> : !task ? <LoadingState /> : <>
      <PageHeader title={task.title} titleLevel={2} />
      {task.student_id && <p><Link href={'/hub/students/' + task.student_id}>Mở hồ sơ học viên</Link></p>}
      <DetailTabs sections={[
        { key: 'update', label: 'Thông tin', content: <Action reset={false} submit={async form => {
        await write('PATCH', 'tasks/' + id, {
          status: form.get('status'), due_on: form.get('due_on') || null, version: task.version,
          assignee_id: form.get('assignee_id') || task.assignee_id,
        });
        setNotice('Đã lưu công việc.');
        reload();
        onSaved?.();
      }}>
        <Select label="Trạng thái" name="status" items={statusOptions} initial={task.status} required empty="Chọn trạng thái" />
        <DueField initial={task.due_on ?? ''} />
        {task.can_assign && (!task.has_student || task.student_id)
          ? <Assignees student={task.student_id ?? undefined} task={task} />
          : <Field label="Người phụ trách" initial={task.assignee_name} readOnly />}
      </Action> },
        { key: 'activity', label: 'Hoạt động', content: <>
          <h3>Nhật ký thay đổi</h3>
          {task.history.length ? <ol>{task.history.map(entry => <HistoryEntry key={entry.id} entry={entry} />)}</ol>
            : <EmptyState title="Chưa có hoạt động." />}
        </> },
      ]} />
      <Button variant="ghost" onClick={reload}>Tải bản mới</Button>
    </>}
  </section>;
}

export function TaskPage({ id }: { id: string }) {
  return <PageContainer className="crm">
    <PageHeader title="Chi tiết công việc" actions={<Link href={base}>Quay lại danh sách</Link>} />
    <TaskEditor id={id} />
  </PageContainer>;
}

const taskGroups = [...dues, { id: 'done', name: 'Đã hoàn thành' }];

function TaskGroups({ result, selected, open }: {
  result: Result; selected?: string; open: (id: string, trigger: HTMLAnchorElement) => void;
}) {
  const rows = new Map<string, Task[]>();
  for (const task of result.items) {
    const group = task.status === 'done' ? 'done' : !task.due_on ? 'none'
      : task.due_on < result.today ? 'overdue' : task.due_on === result.today ? 'today' : 'upcoming';
    const items = rows.get(group) ?? [];
    items.push(task);
    rows.set(group, items);
  }
  return <div className="task-groups">
    {taskGroups.map(({ id, name }) => {
      const items = rows.get(id);
      return items && <div className="task-group" key={id}>
        <h2>{name} <span className="workspace-count">{items.length}</span></h2>
        <ul aria-label={name}>{items.map(task => <li key={task.id} data-current={task.id === selected || undefined}>
          <Link href={base + '/' + task.id} data-task={task.id} aria-current={task.id === selected ? 'true' : undefined}
            onClick={event => {
              if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              open(task.id, event.currentTarget);
            }}>{task.title}</Link>
          <span className="task-row-assignee">{task.assignee_name}</span>
          {badge(task.status)}
          <span className={id === 'overdue' ? 'task-row-overdue' : undefined}>
            {task.due_on && <time dateTime={task.due_on}>{dateLabel(task.due_on)}</time>}
          </span>
        </li>)}</ul>
      </div>;
    })}
  </div>;
}

export function Tasks({ student, due, completed, creating, manager }: {
  student?: string; due?: string; completed: boolean; creating: boolean; manager: boolean;
}) {
  const initial = new URLSearchParams();
  if (due && dues.some(item => item.id === due)) initial.set('due', due);
  if (completed) initial.set('status', 'done');
  const [query, setQuery] = useState(initial.toString());
  const [revision, refresh] = useState(0);
  const [selected, select] = useState<string>();
  const [created, setCreated] = useState<string>();
  const [filterReset, resetFilters] = useState(0);
  const trigger = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLDivElement>(null);
  const search = new URLSearchParams(query);
  const { data: result, error, loading } = useResource<Result>('tasks?' + query, revision);
  const { data: assignees } = useResource<Option[]>('tasks/assignees');
  const scopes = [{ id: 'mine', name: 'Việc của tôi' }, { id: 'created', name: 'Việc tôi tạo' }];
  if (manager) scopes.push({ id: 'all', name: 'Tất cả công việc' });
  const reload = () => refresh(value => value + 1);
  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    new FormData(event.currentTarget).forEach((value, key) => { if (value) params.set(key, String(value)); });
    setQuery(params.toString());
    const disclosure = event.currentTarget.closest('details');
    if (disclosure) {
      disclosure.querySelector('summary')?.focus({ preventScroll: true });
      disclosure.open = false;
    }
  }
  function close() {
    select(undefined);
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
      else heading.current?.focus({ preventScroll: true });
    });
  }
  const title = student ? 'Tạo công việc' : query === initial.toString()
    ? completed ? 'Đã hoàn thành' : dues.find(item => item.id === due)?.name ?? 'Việc của tôi'
    : 'Công việc';
  return <div className="student-split task-split">
    <PageContainer className="crm task-list">
      <div ref={heading} tabIndex={-1}><PageHeader title={title}
        badge={result && <span className="workspace-count">{result.total}</span>} /></div>
      {created && <p role="status">Đã tạo công việc. <Link href={base + '/' + created}>Mở công việc vừa tạo</Link></p>}
      {(!student || !created) && <Create student={student} expanded={!!student || creating} saved={id => { setCreated(id); reload(); }} />}
      {student && created && <Link href={base}>Về danh sách công việc</Link>}
      <details className="list-filter-disclosure">
        <summary>Bộ lọc{[...search.keys()].some(key => key !== 'page' && !(key === 'scope' && search.get(key) === 'mine'))
          && <span className="workspace-count" aria-label="Đang lọc">•</span>}</summary>
        <FilterBar key={filterReset} onSubmit={filter} compact actions={<>
          <Button type="submit">Áp dụng</Button>
          <Button variant="secondary" onClick={() => { setQuery(initial.toString()); resetFilters(value => value + 1); }}>Đặt lại</Button>
        </>}>
          <Select label="Phạm vi" name="scope" items={scopes} initial={search.get('scope') ?? 'mine'} required empty="Chọn phạm vi" />
          {assignees && <Select label="Người phụ trách" name="assignee_id" items={assignees} initial={search.get('assignee_id') ?? ''} />}
          <Select label="Trạng thái" name="status" items={statusOptions} initial={search.get('status') ?? ''} />
          <Select label="Hạn xử lý" name="due" items={dues} initial={search.get('due') ?? ''} />
        </FilterBar>
      </details>
      <ResultsRegion className="crm-list" loading={loading}>
        {error ? <ErrorState message={error} retry={reload} /> : result && (result.items.length ?
          <TaskGroups result={result} selected={selected} open={(id, link) => {
            trigger.current = link;
            select(id);
          }} /> : <EmptyState title="Không có công việc trong phạm vi đã chọn." />)}
        {result && <Pagination page={result.page} total={result.total} limit={result.limit} onPage={page => {
          search.set('page', String(page));
          setQuery(search.toString());
        }} />}
      </ResultsRegion>
    </PageContainer>
    {selected && <DetailPanel task label="Chi tiết công việc" href={base + '/' + selected} close={close}>
      <div className="detail-panel-content"><TaskEditor key={selected} id={selected} onSaved={reload} /></div>
    </DetailPanel>}
  </div>;
}

export function TaskSummary() {
  const { data, error, loading } = useResource<{ today: number; overdue: number }>('tasks/summary');
  const { data: today, error: listError } = useResource<Result>('tasks?due=today');
  return <section className="panel dashboard-task-card">
    <h2>Việc của tôi</h2>
    {loading && <LoadingState compact />}
    {error && <p role="status">Chưa tải được số công việc. <Link href={base}>Mở danh sách</Link></p>}
    {data && <div className="crm-actions">
      <Link href={base + '?due=today'}>Đến hạn hôm nay ({data.today})</Link>
      <Link href={base + '?due=overdue'}>Quá hạn ({data.overdue})</Link>
    </div>}
    {today && (today.items.length > 0 ? <ul>{today.items.slice(0, 4).map(task =>
      <li key={task.id}><Link href={base + '/' + task.id}>{task.title}</Link>{badge(task.status)}</li>
    )}</ul> : <p>Không có công việc đến hạn hôm nay.</p>)}
    {listError && <p role="status">Chưa tải được danh sách hôm nay.</p>}
  </section>;
}
