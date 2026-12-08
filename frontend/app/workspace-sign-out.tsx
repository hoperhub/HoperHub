'use client';

import { useState } from 'react';
import { Button } from './workspace/ui';

export function SignOut() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function logout() {
    setPending(true);
    setError('');
    try {
      const csrf = await fetch('/api/v1/auth/csrf', { cache: 'no-store' });
      if (csrf.status !== 401) {
        if (!csrf.ok) throw new Error();
        const { csrf_token } = await csrf.json();
        const result = await fetch('/api/v1/auth/logout', {
          method: 'POST',
          headers: { 'X-CSRF-Token': csrf_token },
        });
        if (!result.ok && result.status !== 401) throw new Error();
      }
      window.location.replace('/login');
    } catch {
      setError('Chưa thể đăng xuất. Vui lòng thử lại.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="actions">
      <Button variant="secondary" onClick={logout} disabled={pending}>{pending ? 'Đang đăng xuất…' : 'Đăng xuất'}</Button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
