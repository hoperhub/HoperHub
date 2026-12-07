'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, json } from '../../workspace/api';
import { Button, EmptyState, ErrorState, FormSection, LoadingState, PageContainer, PageHeader, StatusBadge } from '../../workspace/ui';

const roles = {
  admin: 'Quản trị viên', ceo: 'Quản lý', academic: 'Học vụ',
  admissions: 'Tuyển sinh', finance: 'Tài chính', teacher: 'Giáo viên',
};
const states = { active: 'Đang hoạt động', locked: 'Đã khóa' };
type Account = { id: string; name: string; email: string; role: keyof typeof roles; state: keyof typeof states };
type AccountPage = { items: Account[]; hasMore: boolean };

function AccountForm({ account, onSaved }: { account: Account; onSaved: (account: Account) => void }) {
  const [role, setRole] = useState(account.role);
  const [state, setState] = useState(account.state);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { csrf_token } = await json<{ csrf_token: string }>('auth/csrf');
      const updated = await json<Account>('users/' + account.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf_token },
        body: JSON.stringify({ role, state }),
      });
      onSaved(updated);
      setMessage('Đã lưu.');
    } catch (error) {
      setError(error instanceof ApiError && error.code === 'LAST_ADMIN'
        ? 'Cần giữ ít nhất một quản trị viên đang hoạt động.'
        : error instanceof Error ? error.message : 'Không thể lưu tài khoản.');
    } finally {
      setSaving(false);
    }
  }

  return <form className="panel" onSubmit={save} aria-label={account.email}>
    <div className="account-card-head"><div><h2>{account.name}</h2><p>{account.email}</p></div>
      <StatusBadge value={account.state}>{states[account.state]}</StatusBadge></div>
    <FormSection className="account-fields" disabled={saving}>
      <label className="field">Vai trò <select value={role} onChange={event => setRole(event.target.value as Account['role'])}>
        {Object.entries(roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="field">Trạng thái <select value={state} onChange={event => setState(event.target.value as Account['state'])}>
        {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <Button type="submit" disabled={saving || (role === account.role && state === account.state)}>
        {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
      </Button>
    </FormSection>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </form>;
}

export function Accounts() {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<AccountPage>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    json<AccountPage>('users?page=' + page, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [page, revision]);

  function goTo(next: number) {
    setData(undefined);
    setError('');
    setPage(next);
  }

  return <PageContainer>
    <PageHeader title="Quản lý tài khoản" description="Cập nhật vai trò và trạng thái truy cập." />
    {error && <ErrorState message={error} retry={() => { setError(''); setRevision(value => value + 1); }} />}
    {!error && !data && <LoadingState />}
    {data && <div className="account-settings">
      {!data.items.length && <EmptyState title="Không có tài khoản trên trang này." />}
      {data.items.map(account => <AccountForm key={account.id} account={account} onSaved={updated => {
        setData(current => current && { ...current, items: current.items.map(item => item.id === updated.id ? updated : item) });
      }} />)}
    </div>}
    <nav className="actions" aria-label="Phân trang tài khoản">
      <Button variant="secondary" disabled={page === 1 || (!data && !error)} onClick={() => goTo(page - 1)}>Trang trước</Button>
      <span>Trang {page}</span>
      <Button variant="secondary" disabled={!data?.hasMore} onClick={() => goTo(page + 1)}>Trang sau</Button>
    </nav>
  </PageContainer>;
}
