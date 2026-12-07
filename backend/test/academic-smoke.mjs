import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from '../scripts/local-db.mjs';
import { localDay, localTime, shiftDay, utc } from '../dist/academic-time.js';

const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://localhost:3000');
const url = localDatabaseUrl();
const password = process.env.HOPER_DEV_PASSWORD;
if (!password || new URL(url).pathname !== '/hoper_test' || origin.protocol !== 'http:'
  || !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) throw new Error('Use isolated hoper_test.');
const db = await mysql.createConnection({ ...options.mysqlOptions(url), timezone: 'Z' });
const endpoint = path => new URL('/api/v1/' + path, origin);
const get = (path, actor, expected = 200) => call('GET', path, actor, undefined, expected);
const post = (path, actor, body, expected = 201, key = randomUUID()) => call('POST', path, actor, body, expected, key);
const patch = (path, actor, body, expected = 200) => call('PATCH', path, actor, body, expected);
const put = (path, actor, body, expected = 200) => call('PUT', path, actor, body, expected);
const today = localDay();
const day = offset => shiftDay(today, offset);
const fixture = randomUUID().slice(0, 8);

async function call(method, path, actor, body, expected, key) {
  const response = await fetch(endpoint(path), { method, headers: { ...actor?.headers,
    ...(body && { Origin: origin.origin, 'Content-Type': 'application/json' }), ...(key && { 'Idempotency-Key': key }) },
    body: body && JSON.stringify(body) });
  const data = await response.json();
  assert.equal(response.status, expected, method + ' ' + path + ' ' + (data.code ?? 'ok'));
  return data;
}

async function login(email) {
  const response = await fetch(endpoint('auth/login'), { method: 'POST', headers: {
    Origin: origin.origin, 'Content-Type': 'application/json',
  }, body: JSON.stringify({ email, password }) });
  assert.equal(response.status, 200);
  const actor = { user: await response.json(), headers: { Cookie: response.headers.get('set-cookie').split(';')[0] } };
  actor.headers['X-CSRF-Token'] = (await get('auth/csrf', actor)).csrf_token;
  return actor;
}

try {
  const manager = await login('ceo@example.test');
  const admissions = await login('admissions@example.test');
  const teacher = await login('teacher@example.test');
  const otherId = randomUUID();
  const otherEmail = 'other-teacher-' + fixture + '@example.test';
  await db.execute("INSERT INTO users(id,email,display_name,password_hash,role_id) SELECT ?,?,'New Teacher',password_hash,'teacher' FROM users WHERE id=?",
    [otherId, otherEmail, teacher.user.id]);
  const other = await login(otherEmail);
  const self = (await get('teachers', teacher)).items[0];
  const substitute = await post('teachers', manager, { name: 'Substitute ' + fixture, user_id: otherId });
  const program = await post('programs', manager, { name: 'Fixture ' + fixture, code: 'fixture-' + fixture });
  const level = await post('levels', manager, { name: 'Level ' + fixture, code: 'beginner', program_id: program.id });
  await get('classes', undefined, 401);
  await post('classes', teacher, { name: 'Forbidden', program: program.id, capacity: 1, kind: 'GROUP' }, 403);
  await post('classes', manager, { name: 'Invalid', program: program.id, capacity: 2, kind: 'ONE_TO_ONE' }, 400);
  const classroom = async (name, capacity = 2) => post('classes', manager, {
    name: name + ' ' + fixture, program: program.id, level_id: level.id, kind: capacity === 1 ? 'ONE_TO_ONE' : 'GROUP', capacity,
  });
  const first = await classroom('First');
  const second = await classroom('Second', 1);
  const pair = await classroom('Capacity', 1);
  const assign = (cls, instructor) => post('classes/' + cls.id + '/assignments', manager, { teacher_id: instructor.id, starts: today });
  await assign(first, self);
  await assign(second, substitute);
  await assign(pair, self);
  assert.equal((await get('classes', teacher)).items.some(row => row.id === first.id), true);
  await get('classes/' + first.id, other, 404);
  const student = await post('students', admissions, { name: 'Student ' + fixture, level_id: level.id });
  const extra = await post('students', admissions, { name: 'Extra ' + fixture });
  const third = await post('students', admissions, { name: 'Third ' + fixture });
  const enrolled = await post('enrollments', admissions, { student_id: student.id, class_id: first.id, starts: today });
  const competitorResults = await Promise.all([extra, third].map(person => fetch(endpoint('enrollments'), {
    method: 'POST', headers: { ...manager.headers, Origin: origin.origin, 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
    body: JSON.stringify({ student_id: person.id, class_id: pair.id, starts: today }),
  })));
  assert.deepEqual(competitorResults.map(result => result.status).sort(), [201, 409]);
  assert.equal((await competitorResults.find(result => result.status === 409).json()).code, 'CAPACITY_CONFLICT');
  const meeting = await post('sessions', manager, { class_id: first.id, starts: day(1) + 'T10:00', ends: day(1) + 'T11:00' });
  const sid = meeting.sessions[0];
  const detail = await get('sessions/' + sid, teacher);
  assert.deepEqual(detail.roster, [{ student_id: student.id, name: 'Student ' + fixture }]);
  assert.equal(detail.starts, day(1) + 'T10:00');
  const [[stored]] = await db.execute('SELECT starts_at FROM class_sessions WHERE id=?', [sid]);
  assert.equal(stored.starts_at.toISOString(), utc(detail.starts).toISOString());
  await get('sessions/' + sid, other, 404);
  await put('sessions/' + sid + '/attendance', other, { version: 1, entries: [] }, 404);
  await put('sessions/' + sid + '/attendance', teacher, { version: 1, entries: [] }, 409);
  const moveKey = randomUUID();
  const move = { class_id: second.id, starts: day(2) };
  const placement = await post('enrollments/' + enrolled.id + '/place', admissions, move, 200, moveKey);
  assert.deepEqual(await post('enrollments/' + enrolled.id + '/place', admissions, move, 200, moveKey), placement);
  const memberships = (await get('enrollments/' + enrolled.id, manager)).memberships;
  assert.equal(memberships.length, 2);
  assert.equal(memberships[1].to_on, day(2));
  assert.equal((await get('sessions/' + sid, teacher)).roster[0].student_id, student.id);
  const next = await post('sessions', manager, { class_id: second.id, starts: day(2) + 'T10:00', ends: day(2) + 'T11:00' });
  assert.equal((await get('sessions/' + next.sessions[0], other)).roster[0].student_id, student.id);
  assert.equal((await post('sessions', manager, { class_id: pair.id, starts: day(1) + 'T10:30', ends: day(1) + 'T11:30' }, 409)).code, 'SCHEDULE_CONFLICT');

  async function lead(learner) {
    const data = await post('leads', admissions, {
      contact: 'Guardian ' + fixture, channel: 'guardian-' + fixture + '@example.test', learner, program_id: program.id,
    });
    await patch('leads/' + data.id, admissions, { status: 'CONTACTED', note: 'Fixture contacted' });
    return data;
  }
  const trialLead = await lead('CRM student ' + fixture);
  const trialInput = (starts, ends) => ({ lead_id: trialLead.id, teacher_id: teacher.user.id, starts: utc(starts).toISOString(), ends: utc(ends).toISOString() });
  assert.equal((await post('trials', admissions, trialInput(day(1) + 'T10:30', day(1) + 'T11:30'), 409)).code, 'SCHEDULE_CONFLICT');
  const trial = await post('trials', admissions, trialInput(day(3) + 'T09:00', day(3) + 'T10:00'));
  assert.equal((await post('sessions', manager, { class_id: first.id, starts: day(3) + 'T09:30', ends: day(3) + 'T10:30' }, 409)).code, 'SCHEDULE_CONFLICT');
  await db.execute('UPDATE trials SET starts_at=UTC_TIMESTAMP(3)-INTERVAL 2 HOUR,ends_at=UTC_TIMESTAMP(3)-INTERVAL 1 HOUR WHERE id=?', [trial.id]);
  await patch('trials/' + trial.id, admissions, { version: 1, action: 'complete', outcome: 'Attended' });
  const conversion = 'leads/' + trialLead.id + '/convert';
  const [[before]] = await db.query('SELECT COUNT(*) AS n FROM students');
  const full = await post(conversion, admissions, { class_id: pair.id, starts: day(3) }, 409);
  assert.equal(full.code, 'CAPACITY_CONFLICT');
  assert.deepEqual((await db.query('SELECT COUNT(*) AS n FROM students'))[0][0], before);
  assert.equal((await get('leads/' + trialLead.id, admissions)).status, 'TRIAL_ATTENDED');
  const key = randomUUID();
  const body = { class_id: first.id, starts: day(3) };
  const [converted, replay] = await Promise.all([post(conversion, admissions, body, 201, key), post(conversion, admissions, body, 201, key)]);
  assert.deepEqual(replay, converted);
  assert.equal((await get('leads/' + trialLead.id, admissions)).status, 'ENROLLED');
  assert.equal((await get('enrollments/' + converted.id, admissions)).memberships[0].class_id, first.id);
  await post(conversion, admissions, { class_id: second.id, starts: day(3) }, 409, key);

  const generated = await post('class-schedules', manager, { class_id: first.id, starts_on: day(7), weeks: 2 });
  assert.equal(generated.sessions.length, 6);
  const firstGenerated = await get('sessions/' + generated.sessions[0], manager);
  assert.equal(firstGenerated.starts.slice(-5), '18:00');
  assert.equal(firstGenerated.ends.slice(-5), '19:00');
  const changed = await post('sessions/' + generated.sessions[0] + '/reschedule', manager, {
    action: 'substitute', version: 1, teacher_id: substitute.id, reason: 'Test substitution',
  }, 200);
  assert.equal(changed.version, 2);
  await get('sessions/' + changed.id, teacher, 404);
  await get('sessions/' + changed.id, other);
  await get('classes/' + first.id, other, 404);
  const cancelled = await post('sessions/' + generated.sessions[1] + '/reschedule', manager, {
    action: 'cancel', version: 1, reason: 'Fixture cancellation',
  }, 200);
  const makeup = { starts: day(5) + 'T12:00', ends: day(5) + 'T13:00' };
  await post('sessions/' + cancelled.id + '/makeup', manager, makeup);
  await post('sessions/' + cancelled.id + '/makeup', manager, makeup, 409);
  const monday = day(14);
  const weekday = new Date(monday + 'T00:00:00Z').getUTCDay() || 7;
  await put('teachers/' + substitute.id + '/availability', manager, {
    timezone: 'Asia/Ho_Chi_Minh', effective_on: today,
    windows: [{ weekday, start_minute: 720, end_minute: 780, valid_from: today }],
  });
  assert.equal((await post('sessions', manager, { class_id: second.id, starts: monday + 'T10:00', ends: monday + 'T11:00' }, 409)).code, 'TEACHER_OUTSIDE_AVAILABILITY');

  // Synthetic elapsed session on the original membership's date for teacher E2E.
  const historicalStart = utc(today + 'T00:00');
  await db.execute('UPDATE class_sessions SET starts_at=?,ends_at=? WHERE id=?', [historicalStart, new Date(+historicalStart + 60000), sid]);
  const path = 'sessions/' + sid;
  const mark = { student_id: student.id, status: 'PRESENT' };
  await put(path + '/attendance', teacher, { version: 1, entries: [mark, mark] }, 400);
  await put(path + '/attendance', teacher, { version: 1, entries: [{ ...mark, student_id: extra.id }] }, 400);
  const marked = await put(path + '/attendance', teacher, { version: 1, entries: [mark] });
  assert.deepEqual(marked.attendance, [mark]);
  await put(path + '/lesson-log', teacher, { version: 1, note: 'Stale' }, 409);
  assert.equal((await put(path + '/lesson-log', teacher, { version: 2, note: 'Synthetic lesson note' })).note, 'Synthetic lesson note');
  await post(path + '/reschedule', manager, { version: 3, action: 'complete', reason: 'Complete' }, 200);
  const locked = await post(path + '/reschedule', manager, { version: 4, action: 'cancel', reason: 'Denied' }, 409);
  assert.equal(locked.code, 'SESSION_LOCKED');
  await get(path + '/history', teacher, 403);
  const history = (await get(path + '/history', manager)).items;
  assert.ok(history.some(event => event.action === 'attendance' && event.details.after[0].status === 'PRESENT'));
  const [[attendance]] = await db.execute('SELECT COUNT(*) AS n FROM attendance WHERE session_id=?', [sid]);
  assert.equal(attendance.n, 1);
  await patch('students/' + student.id, admissions, { state: 'archived' });
  assert.equal((await get(path, teacher)).roster[0].student_id, student.id);
  assert.equal((await get('enrollments/' + enrolled.id, manager)).memberships.length, 2);
  console.log('B5 academic smoke passed: enrollment and move, capacity race, conversion rollback/replay, UTC, conflicts, recurring sessions, teacher scope, attendance/note audit and history.');
} finally {
  await db.end();
}
