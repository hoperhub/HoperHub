import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from '../scripts/local-db.mjs';

const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://localhost:3000');
const databaseUrl = localDatabaseUrl();
const password = process.env.HOPER_DEV_PASSWORD;
if (!password || process.env.HOPER_TRIAL_DEMO !== '1' || new URL(databaseUrl).pathname !== '/hoper_test'
    || origin.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) {
  throw new Error('Use isolated local hoper_test with fictional fixtures.');
}
const db = await mysql.createConnection({ ...options.mysqlOptions(databaseUrl), timezone: 'Z' });
const get = (path, actor, status = 200) => call('GET', path, actor, undefined, status);
const post = (path, actor, body, status = 201) => call('POST', path, actor, body, status);
const patch = (path, actor, body, status = 200) => call('PATCH', path, actor, body, status);
const fixture = randomUUID().slice(0, 8);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const nextDay = new Date(new Date(today).getTime() + 86400000).toISOString().slice(0, 10);

async function call(method, path, actor, body, expected) {
  const response = await fetch(new URL('/api/v1/' + path, origin), {
    method, headers: { ...actor?.headers, ...(body && { 'Content-Type': 'application/json', Origin: origin.origin }) },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(response.status, expected, method + ' ' + path + ': ' + (result.code ?? 'ok'));
  return result;
}

async function login(email) {
  const response = await fetch(new URL('/api/v1/auth/login', origin), {
    method: 'POST', headers: { Origin: origin.origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 200, email);
  const actor = { user: await response.json(), headers: { Cookie: response.headers.get('set-cookie').split(';')[0] } };
  actor.headers['X-CSRF-Token'] = (await get('auth/csrf', actor)).csrf_token;
  return actor;
}

async function addUser(role, label) {
  const id = randomUUID();
  const email = label + '-' + fixture + '@example.test';
  await db.execute(
    'INSERT INTO users (id, email, display_name, password_hash, role_id) SELECT ?, ?, ?, password_hash, ? FROM users WHERE email = ?',
    [id, email, label, role, 'ceo@example.test'],
  );
  return { id, email };
}

try {
  const otherAccount = await addUser('admissions', 'other-admissions');
  const academicAccount = await addUser('academic', 'academic');
  const unlinkedTeacher = await addUser('teacher', 'unlinked-teacher');
  const manager = await login('ceo@example.test');
  const admissions = await login('admissions@example.test');
  const other = await login(otherAccount.email);
  const academic = await login(academicAccount.email);
  const teacher = await login('teacher@example.test');
  await get('students', undefined, 401);
  await get('students', teacher, 403);
  await get('guardians', academic, 403);
  const level = (await get('levels', manager)).items[0];
  assert.ok(level);

  const student = await post('students', admissions, { name: 'Student ' + fixture, birth_date: '2012-10-01', level_id: level.id });
  const sibling = await post('students', admissions, { name: 'Sibling ' + fixture });
  const unrelated = await post('students', other, { name: 'Outside ' + fixture });
  assert.equal((await get('students?q=' + fixture + '&limit=1&page=2', admissions)).total, 2);
  await get('students/' + unrelated.id, admissions, 404);
  await patch('students/' + student.id, other, { name: 'Denied' }, 404);
  const academicStudent = await get('students/' + student.id, academic);
  assert.ok(!('birth_date' in academicStudent) && !('relationships' in academicStudent));
  await post('students', manager, { name: 'Invalid', birth_date: '2099-01-01' }, 400);
  await patch('students/' + student.id, admissions, { name: null }, 400);
  assert.equal((await patch('students/' + student.id, admissions, { level_id: null })).level_id, null);

  const guardian = await post('guardians', admissions, { name: 'Guardian ' + fixture, email: 'guardian-' + fixture + '@example.test' });
  const second = await post('guardians', admissions, { name: 'Second guardian ' + fixture, phone: '+84 (900) 000-123' });
  assert.equal(second.phone, '+84900000123');
  const hidden = await post('guardians', other, { name: 'Hidden guardian ' + fixture, email: 'private-' + fixture + '@example.test' });
  assert.equal((await get('guardians?q=private-' + fixture, admissions)).total, 0);
  const link = (studentId, guardianId, actor = admissions, primary = false, status = 201) =>
    post('students/' + studentId + '/guardians', actor, { guardian_id: guardianId, relationship: 'Guardian', is_primary: primary }, status);
  await link(student.id, hidden.id, admissions, false, 404);
  const first = await link(student.id, guardian.id, admissions, true);
  assert.equal((await link(student.id, guardian.id, admissions, true, 409)).code, 'LINK_EXISTS');
  await link(sibling.id, guardian.id);
  await link(unrelated.id, guardian.id, manager);
  assert.equal((await get('guardians/' + guardian.id, admissions)).relationships.length, 2);
  await patch('guardians/' + guardian.id, admissions, { email: 'changed@example.test' }, 404);
  await patch('guardians/' + guardian.id, manager, { state: 'archived' }, 409);
  await link(student.id, second.id, admissions, true);
  const pairPath = 'students/' + student.id + '/guardians/';
  const verified = await patch(pairPath + second.id, admissions, { verified: true });
  assert.ok(verified.verified_at);
  let relationships = (await get('students/' + student.id, admissions)).relationships;
  assert.equal(relationships.filter(row => row.is_primary && !row.ended_at).length, 1);
  assert.equal(relationships.find(row => row.id === first.id).is_primary, 0);
  await post(pairPath + second.id + '/end', admissions, { reason: 'Fixture ended' }, 201);
  const relink = await link(student.id, second.id, admissions);
  assert.notEqual(relink.id, verified.id);
  assert.equal(relink.verified_at, null);
  relationships = (await get('students/' + student.id, admissions)).relationships;
  assert.ok(relationships.some(row => row.id === verified.id && row.ended_at && row.verified_at));
  assert.equal((await patch('students/' + student.id, admissions, { state: 'archived' })).id, student.id);
  assert.equal((await get('students/' + student.id, manager)).relationships.length, 3);

  const self = (await get('teachers', teacher)).items[0];
  assert.ok(self && !('user_id' in self));
  const createdTeacher = await post('teachers', academic, { name: 'Teacher ' + fixture, user_id: unlinkedTeacher.id, skills: ['Speaking', 'Speaking'] });
  assert.deepEqual(createdTeacher.skills, ['Speaking']);
  await get('teachers/' + createdTeacher.id, teacher, 404);
  await get('teachers/' + createdTeacher.id + '/availability', admissions, 403);
  assert.ok(!('skills' in await get('teachers/' + createdTeacher.id, admissions)));
  await post('teachers', manager, { name: 'Duplicate', user_id: unlinkedTeacher.id }, 409);
  await patch('teachers/' + createdTeacher.id, manager, { skills: [99] }, 400);
  const windows = 'teachers/' + createdTeacher.id + '/availability';
  const slot = { weekday: 2, start_minute: 540, end_minute: 600, valid_from: today };
  const set = (actor, effective_on, windowsData, status = 200) =>
    call('PUT', windows, actor, { timezone: 'Asia/Ho_Chi_Minh', effective_on, windows: windowsData }, status);
  await set(admissions, today, [slot], 403);
  assert.equal((await set(manager, today, [slot, { ...slot, start_minute: 570 }], 409)).code, 'AVAILABILITY_OVERLAP');
  await set(academic, today, [slot]);
  await set(academic, nextDay, [{ ...slot, weekday: 3, valid_from: nextDay }]);
  assert.equal((await get(windows + '?on=' + today, manager)).items[0].weekday, 2);
  assert.equal((await get(windows + '?on=' + nextDay, manager)).items[0].weekday, 3);
  assert.equal((await patch('teachers/' + createdTeacher.id, academic, { name: 'Teacher updated' })).name, 'Teacher updated');

  async function attended(name) {
    const lead = await post('leads', admissions, { contact: 'Lead guardian ' + fixture, channel: 'lead-' + fixture + '@example.test', program_id: level.program_id, learner: name });
    await patch('leads/' + lead.id, admissions, { status: 'CONTACTED', note: 'Fixture contacted' });
    const trialRequest = { ...admissions, headers: { ...admissions.headers, 'Idempotency-Key': randomUUID() } };
    const start = Date.now() + 7 * 86400000;
    const trial = await post('trials', trialRequest, { lead_id: lead.id, teacher_id: unlinkedTeacher.id,
      starts: new Date(start).toISOString(), ends: new Date(start + 3600000).toISOString() });
    await patch('teachers/' + createdTeacher.id, academic, { state: 'archived' }, 409);
    await db.execute('UPDATE trials SET starts_at=UTC_TIMESTAMP(3)-INTERVAL 2 HOUR, ends_at=UTC_TIMESTAMP(3)-INTERVAL 1 HOUR WHERE id=?', [trial.id]);
    await patch('trials/' + trial.id, admissions, { version: 1, action: 'complete', outcome: 'Attended' });
    return lead;
  }
  const lead = await attended('Converted ' + fixture);
  const path = 'leads/' + lead.id + '/convert';
  await post(path, other, {}, 404);
  const count = async table => (await db.query('SELECT COUNT(*) AS total FROM ' + table))[0][0].total;
  const baseline = await count('students');
  await post(path, admissions, { guardian_id: hidden.id }, 404);
  assert.equal(await count('students'), baseline, 'student creation rolled back if guardian check fails');
  const [receipt, replay] = await Promise.all([post(path, admissions, {}, 200), post(path, admissions, {}, 200)]);
  assert.deepEqual(receipt, replay);
  assert.equal(receipt.state, 'PENDING_ENROLLMENT');
  assert.equal(await count('students'), baseline + 1);
  assert.equal((await post(path, admissions, { student_name: 'Different' }, 409)).code, 'PEOPLE_ALREADY_LINKED');
  assert.equal((await get('leads/' + lead.id, admissions)).status, 'TRIAL_ATTENDED');
  assert.equal((await get('leads/' + lead.id, admissions)).conversion, 'PENDING_ENROLLMENT');
  const staged = await get('students/' + receipt.student_id, admissions);
  assert.equal(staged.relationships[0].guardian_id, receipt.guardian_id);
  assert.equal(staged.relationships[0].verified_at, null);
  const nextLead = await attended('Do not overwrite');
  const exact = await post('leads/' + nextLead.id + '/convert', admissions, {
    student_id: receipt.student_id, guardian_id: receipt.guardian_id, relationship: 'Do not replace',
  }, 200);
  assert.equal(exact.link_id, receipt.link_id);
  assert.deepEqual(await get('students/' + receipt.student_id, admissions), staged);
  await patch('students/' + receipt.student_id, admissions, { state: 'archived' });
  assert.deepEqual(await post(path, admissions, {}, 200), receipt);
  const [[enrollment]] = await db.execute('SELECT COUNT(*) AS n FROM enrollments WHERE lead_id IN (?,?)', [lead.id, nextLead.id]);
  assert.equal(enrollment.n, 0, 'staging without class_id does not implicitly enroll');
  assert.equal((await patch('teachers/' + createdTeacher.id, academic, { state: 'archived', user_id: null })).state, 'archived');
  console.log('B4 smoke passed: scoped CRUD, many-to-many history, primary/verification, teacher links and availability, rollback, concurrent conversion and retained references.');
} finally {
  await db.end();
}
