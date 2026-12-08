const { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const deriveKey = promisify(scrypt);
const costs = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const sessionSeconds = 8 * 60 * 60;
const cookieName = 'hoper_session';
const roles = ['admin', 'ceo', 'academic', 'admissions', 'finance', 'teacher'];
const academicWrites = ['catalog.manage', 'class.manage', 'schedule.manage'];
const enrollment = ['enrollment.read', 'enrollment.place'];
const teaching = ['class.read', 'schedule.read', 'attendance.write', 'lesson_note.write'];
const billing = ['tuition_plan.manage', 'invoice.read', 'invoice.manage', 'payment.read', 'payment.record', 'payment.confirm', 'payment.allocate'];
const roleGrants = new Map([
  ['admin', ['identity.admin', 'audit.read', 'hub.access']],
  ['ceo', ['hub.access', 'lead.read', 'lead.manage', 'lead.assign', 'trial.read', 'trial.manage', 'admission.convert', 'student.read', 'student.manage', 'guardian.read', 'guardian.manage', 'people.relationship.manage', 'teacher.read', 'teacher.manage', 'teacher.availability.read', 'catalog.read', ...academicWrites, ...enrollment, ...teaching]],
  ['academic', ['hub.access', 'trial.read', 'student.read', 'teacher.read', 'teacher.manage', 'teacher.availability.read', 'catalog.read', ...academicWrites, ...enrollment, ...teaching]],
  ['admissions', ['hub.access', 'lead.read', 'lead.manage', 'trial.read', 'trial.manage', 'admission.convert', 'student.read', 'student.manage', 'guardian.read', 'guardian.manage', 'people.relationship.manage', 'teacher.read', 'catalog.read', 'class.read', ...enrollment]],
  ['finance', ['hub.access', ...billing]],
  ['teacher', ['teacher.access', 'trial.read', 'teacher.read', 'teacher.availability.read', ...teaching]],
]);
roleGrants.get('ceo').push(...billing, 'invoice.discount.approve');
for (const role of roles) roleGrants.get(role).push('dashboard.read');
for (const role of ['ceo', 'academic', 'admissions', 'finance']) roleGrants.get(role).push('report.read');

for (const role of ['admin', 'ceo', 'academic', 'admissions', 'finance']) roleGrants.get(role).push('task.access');
for (const role of ['admin', 'ceo']) roleGrants.get(role).push('task.manage');

roleGrants.get('admin').push(...new Set([...roleGrants.values()].flat()));

function hasPermission(role, permission) {
  return roleGrants.get(role)?.includes(permission) ?? false;
}

function equal(a, b) {
  return a.length === b.length && timingSafeEqual(a, b);
}

async function hashPassword(password) {
  if (password.length < 12 || password.length > 128) {
    throw new Error('Password must have 12–128 characters.');
  }
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, 64, costs);
  return ['scrypt-v1', salt.toString('hex'), key.toString('hex')].join('$');
}

async function verifyPassword(password, encoded) {
  if (password.length > 128 || !/^scrypt-v1\$[0-9a-f]{32}\$[0-9a-f]{128}$/.test(encoded)) return false;
  const [, salt, expected] = encoded.split('$');
  const key = await deriveKey(password, Buffer.from(salt, 'hex'), 64, costs);
  return equal(key, Buffer.from(expected, 'hex'));
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest();
}

function newSession() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: tokenHash(token), nonce: randomBytes(32) };
}

function readSessionCookie(header = '') {
  const matches = header.split(';').map(part => part.trim()).filter(part => part.startsWith(cookieName + '='));
  if (matches.length !== 1) return undefined;
  const token = matches[0].slice(cookieName.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

function sessionCookie(token, secure, maxAge = sessionSeconds) {
  return [cookieName + '=' + token, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=' + maxAge,
    ...(secure ? ['Secure'] : [])].join('; ');
}

function csrfToken(secret, nonce) {
  return createHmac('sha256', secret).update(nonce).digest('base64url');
}

function validCsrf(secret, nonce, token = '') {
  return /^[A-Za-z0-9_-]{43}$/.test(token) && equal(Buffer.from(csrfToken(secret, nonce)), Buffer.from(token));
}

module.exports = {
  csrfToken, hashPassword, hasPermission, newSession, readSessionCookie, roles,
  sessionCookie, sessionSeconds, tokenHash, validCsrf, verifyPassword,
};
