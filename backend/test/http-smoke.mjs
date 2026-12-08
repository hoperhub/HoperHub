import assert from 'node:assert/strict';

const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://localhost:3000');
const password = process.env.HOPER_DEV_PASSWORD;
if (process.env.NODE_ENV === 'production' || !password || origin.protocol !== 'http:'
    || !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) {
  throw new Error('Smoke test requires a local HTTP origin and a fictional test password.');
}

const request = (path, options) => fetch(new URL(path, origin), { redirect: 'manual', ...options });
const api = (path, options) => request('/api/v1' + path, options);
const login = (email, header = origin.origin) => api('/auth/login', {
  method: 'POST',
  headers: { Origin: header, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});

assert.equal((await api('/health/live')).status, 200, 'Live via Next proxy');
assert.equal((await api('/health/ready')).status, 200, 'MySQL schema ready via Next proxy');
assert.equal((await request('/')).status, 200, 'Public landing page renders');
const loginHtml = await (await request('/login')).text();
assert.match(loginHtml, /<form\b[^>]*\bmethod="post"/i, 'Native login form must not put credentials in the URL');
assert.equal((await api('/users')).status, 401, 'Anonymous API is denied');
assert.equal((await request('/hub')).status, 307, 'Anonymous workspace redirects');
assert.equal((await login('admin@example.test', 'http://invalid.example')).status, 403, 'Origin was rejected');
assert.equal((await login('not-an-email')).status, 400, 'Invalid DTO was rejected');

for (const [role, area, title, usersStatus] of [
  ['admin', '/hub', 'Quản trị hệ thống', 200],
  ['ceo', '/hub', 'Tổng quan', 403],
  ['teacher', '/teacher', 'Không gian giáo viên', 403],
]) {
  const signedIn = await login(role + '@example.test');
  assert.equal(signedIn.status, 200, role + ' can sign in');
  assert.equal((await signedIn.json()).role, role);
  const setCookie = signedIn.headers.get('set-cookie');
  assert.match(setCookie ?? '', /HttpOnly.*SameSite=Lax/i);
  const Cookie = setCookie.split(';', 1)[0];
  const headers = { Cookie };
  const workspace = await request(area, { headers });
  assert.equal(workspace.status, 200);
  assert.match(await workspace.text(), new RegExp(title));
  assert.equal((await api('/users', { headers })).status, usersStatus);
  assert.equal((await api('/audit', { headers })).status, usersStatus);
  const other = area === '/hub' ? '/teacher' : '/hub';
  assert.equal((await api('/workspace' + other, { headers })).status, role === 'admin' ? 200 : 403);
  const { csrf_token } = await (await api('/auth/csrf', { headers })).json();
  const logoutRequest = (token) => api('/auth/logout', {
    method: 'POST',
    headers: { ...headers, Origin: origin.origin, ...(token ? { 'X-CSRF-Token': token } : {}) },
  });
  assert.equal((await logoutRequest()).status, 403);
  const logout = await logoutRequest(csrf_token);
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie') ?? '', /Max-Age=0/i);
  assert.equal((await api('/auth/me', { headers })).status, 401, 'Logged-out token is revoked');
}

if (process.env.HOPER_B1_LIFECYCLE_SMOKE === '1') {
  const sessionHeaders = async (email) => {
    const response = await login(email);
    assert.equal(response.status, 200);
    const headers = { Cookie: response.headers.get('set-cookie').split(';', 1)[0] };
    const { csrf_token } = await (await api('/auth/csrf', { headers })).json();
    return { ...headers, Origin: origin.origin, 'X-CSRF-Token': csrf_token, 'Content-Type': 'application/json' };
  };
  const adminHeaders = await sessionHeaders('admin@example.test');
  const teacherHeaders = await sessionHeaders('teacher@example.test');
  const { items: users } = await (await api('/users', { headers: adminHeaders })).json();
  const admin = users.find(user => user.email === 'admin@example.test');
  const teacher = users.find(user => user.email === 'teacher@example.test');
  const update = (user, body, headers = adminHeaders) => api('/users/' + user.id, {
    method: 'PATCH', headers, body: JSON.stringify(body),
  });
  assert.equal((await update(teacher, { role: 'admin' }, teacherHeaders)).status, 403);
  assert.equal((await update(teacher, { role: null })).status, 400);
  const lastAdmin = await update(admin, { state: 'locked' });
  assert.equal(lastAdmin.status, 409);
  assert.equal((await lastAdmin.json()).code, 'LAST_ADMIN');
  const locked = await update(teacher, { state: 'locked' });
  assert.equal(locked.status, 200);
  assert.equal((await locked.json()).state, 'locked');
  try {
    assert.equal((await api('/auth/me', { headers: teacherHeaders })).status, 401);
    assert.equal((await login('teacher@example.test')).status, 401);
    const { items: audit } = await (await api('/audit', { headers: adminHeaders })).json();
    assert.ok(audit.some(entry => entry.request_id === locked.headers.get('x-request-id')
      && entry.target_id === teacher.id && entry.before_state === 'active' && entry.after_state === 'locked'));
  } finally {
    assert.equal((await update(teacher, { state: 'active' })).status, 200);
    assert.equal((await api('/auth/logout', { method: 'POST', headers: adminHeaders })).status, 200);
  }
  console.log('B1 account lifecycle smoke passed.');
}

console.log('B1 smoke passed: public and role layouts, MySQL readiness, login/logout, RBAC and CSRF.');
