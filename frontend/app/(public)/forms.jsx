'use client';

import { useRef, useState } from 'react';
import { api, homeFor, uniq } from '../../client-api.js';

function useAction(action) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const requestInProgress = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setBusy(true);
    setError('');
    const input = Object.fromEntries(new FormData(event.currentTarget));
    try { await action(input); }
    catch (error) { setError(error.message); }
    finally {
      requestInProgress.current = false;
      setBusy(false);
    }
  }
  return { submit, busy, error };
}

function Feedback({ error }) {
  return error ? <p className="feedback error" role="alert">{error}</p> : null;
}

export function LoginForm({ demo, activated }) {
  const { submit, busy, error } = useAction(async input => {
    const account = await api('/auth/login', { method:'POST', body:input });
    location.assign(homeFor(account.role));
  });
  return <div className="auth-box">
    <h1>Đăng nhập Hoper Hub</h1>
    {activated && <p>Tài khoản đã kích hoạt. Bạn có thể đăng nhập.</p>}
    <form method="post" onSubmit={submit}>
      <label>Email<input name="email" type="email" maxLength={254} autoComplete="username" required/></label>
      <label>Mật khẩu<input name="password" type="password" maxLength={128} autoComplete="current-password" required/></label>
      <button className="button" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
      <Feedback error={error}/>
    </form>
    {demo && <details className="demo-access"><summary>Tài khoản mẫu</summary>
      <p>Rio: ceo@hoper.test · Sandy: academic@hoper.test</p>
      <p>admin@hoper.test · teacher@hoper.test · admissions@hoper.test · finance@hoper.test</p>
      <p>Dùng mật khẩu demo cấu hình trên máy của bạn.</p>
    </details>}
  </div>;
}

export function InviteForm() {
  const { submit, busy, error } = useAction(async input => {
    await api('/auth/accept-invite', { method:'POST', body:{ ...input, token:location.hash.slice(1) } });
    location.replace('/login?activated=1');
  });
  return <section className="auth-box">
    <h1>Nhận lời mời vào Hub</h1>
    <form method="post" onSubmit={submit}>
      <label>Mật khẩu mới (ít nhất 12 ký tự)
        <input name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required/>
      </label>
      <button className="button" disabled={busy}>{busy ? 'Đang kích hoạt…' : 'Kích hoạt tài khoản'}</button>
      <Feedback error={error}/>
    </form>
  </section>;
}

export function TrialForm({ programs, program, source }) {
  const [reference, setReference] = useState('');
  const retry = useRef(null);
  const { submit, busy, error } = useAction(async input => {
    const body = { ...input, source };
    const signature = JSON.stringify(body);
    if (retry.current?.signature !== signature) retry.current = { signature, key:uniq() };
    const result = await api('/public/trial-requests', { method:'POST', body, key:retry.current.key });
    setReference(result.reference);
  });
  if (reference) return <div className="receipt" role="status">
    <h3>Đã tiếp nhận đăng ký</h3><p>Đội ngũ Hoper sẽ liên hệ để trao đổi về buổi học thử.</p>
    <p>Mã tiếp nhận <strong>{reference}</strong></p>
  </div>;
  return <form method="post" onSubmit={submit}>
    <label>Tên người liên hệ<input name="contact" autoComplete="name" maxLength={120} required/></label>
    <label>Số điện thoại hoặc email<input name="channel" maxLength={254} required/></label>
    <label>Tên học viên<input name="learner" maxLength={120} required/></label>
    <label>Chương trình quan tâm<select name="program" defaultValue={programs.includes(program) ? program : ''} required>
      <option value="">Chọn…</option>
      {programs.map(item => <option key={item} value={item}>{item}</option>)}
    </select></label>
    <label>Thời gian phù hợp (không bắt buộc)<input name="availability" maxLength={240}/></label>
    <div hidden aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off"/></div>
    <button className="button" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi đăng ký'}</button>
    <Feedback error={error}/>
  </form>;
}
