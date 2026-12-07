'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export function LoginForm() {
  const router = useRouter();
  const inFlight = useRef(false);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { setReady(true); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
      });
      if (!response.ok) {
        setError(response.status === 401 ? 'Email hoặc mật khẩu chưa đúng.' : 'Chưa thể đăng nhập. Vui lòng thử lại sau.');
        return;
      }
      const actor = await response.json();
      router.replace(actor.role === 'teacher' ? '/teacher' : '/hub');
      router.refresh();
    } catch {
      setError('Chưa thể kết nối. Vui lòng thử lại.');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <form className="form" method="post" onSubmit={submit} aria-busy={pending}>
      <label className="field">Email
        <input name="email" type="email" autoComplete="username" required maxLength={254} />
      </label>
      <label className="field">Mật khẩu
        <input name="password" type="password" autoComplete="current-password" required maxLength={128} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={!ready || pending}>{pending ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form>
  );
}
