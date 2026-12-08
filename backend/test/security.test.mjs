import assert from 'node:assert/strict';
import { test } from 'node:test';
import security from '../src/security.cjs';
import { localDatabaseUrl } from '../scripts/local-db.mjs';

test('Onboarding credentials are salted and only the correct password validates', async () => {
  const password = 'fictional-password-for-test';
  const first = await security.hashPassword(password);
  const second = await security.hashPassword(password);
  assert.notEqual(first, second);
  assert.equal(await security.verifyPassword(password, first), true);
  assert.equal(await security.verifyPassword(password + '!', first), false);
  assert.equal(await security.verifyPassword(password, 'unknown'), false);
  await assert.rejects(() => security.hashPassword('short'));
});

test('Session cookies stay host scoped and CSRF values are tied to a session', () => {
  const a = security.newSession();
  const b = security.newSession();
  const secret = 'secret used only to verify test behavior';
  const header = security.sessionCookie(a.token, true);
  assert.match(header, /HttpOnly; SameSite=Lax; Max-Age=28800; Secure/);
  assert.doesNotMatch(header, /Domain=/);
  assert.equal(security.readSessionCookie('other=1; hoper_session=' + a.token), a.token);
  assert.equal(security.readSessionCookie('hoper_session=' + a.token + '; hoper_session=' + b.token), undefined);
  const csrf = security.csrfToken(secret, a.nonce);
  assert.equal(security.validCsrf(secret, a.nonce, csrf), true);
  assert.equal(security.validCsrf(secret, b.nonce, csrf), false);
  assert.equal(security.validCsrf(secret, a.nonce), false);
});

test('Workspace grants are explicit and database setup accepts only dedicated local schemas', () => {
  assert.equal(security.hasPermission('admin', 'identity.admin'), true);
  for (const permission of ['teacher.access', 'lead.assign', 'class.manage', 'attendance.write',
    'lesson_note.write', 'invoice.discount.approve', 'payment.allocate', 'report.read']) {
    assert.equal(security.hasPermission('admin', permission), true, permission);
  }
  assert.equal(security.hasPermission('ceo', 'identity.admin'), false);
  assert.equal(security.hasPermission('teacher', 'hub.access'), false);
  assert.equal(security.hasPermission('teacher', 'teacher.access'), true);
  assert.equal(security.hasPermission('unknown', 'hub.access'), false);
  assert.equal(localDatabaseUrl('mysql://127.0.0.1/hoper_test'), 'mysql://127.0.0.1/hoper_test');
  assert.throws(() => localDatabaseUrl('mysql://production.invalid/hoper_test'));
  assert.throws(() => localDatabaseUrl('mysql://localhost/customer_data'));
  assert.throws(() => localDatabaseUrl('invalid-with-test-credential'), {
    message: 'HOPER_DATABASE_URL must be a valid URL.',
  });
});
