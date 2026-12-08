import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from '../scripts/local-db.mjs';
import { localDay, shiftDay, utc } from '../dist/academic-time.js';

const url = localDatabaseUrl();
const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://localhost:3000');
const password = process.env.HOPER_DEV_PASSWORD;
if (!password || new URL(url).pathname !== '/hoper_test' || origin.protocol !== 'http:' ||
  !['localhost','127.0.0.1','[::1]'].includes(origin.hostname)) throw new Error('Use isolated local hoper_test.');
const db = await mysql.createConnection({ ...options.mysqlOptions(url), timezone: 'Z' });
const today = localDay();
const period = today.slice(0, 7);
const id = randomUUID;
const sql = (query, args) => db.execute(query, args);
const getSection = (payload, key) => payload.sections.find(section => section.key === key);
const metric = (section, key) => section.metrics.find(item => item.key === key)?.value;

async function call(path, status, session, body, version = 'v2') {
  const response = await fetch(new URL('/api/' + version + '/' + path, origin), {
    method: body === undefined ? 'GET' : 'POST', headers: { ...session, ...(body && {
      Origin: origin.origin, 'Content-Type': 'application/json', 'Idempotency-Key': id(),
    }) }, body: body && JSON.stringify(body),
  });
  const failure = response.status === status ? '' : await response.text();
  assert.equal(response.status, status, path + ': ' + failure);
  return response;
}
async function login(email) {
  const response = await call('auth/login', 200, undefined, { email, password }, 'v1');
  const user = await response.json();
  const Cookie = response.headers.get('set-cookie').split(';')[0];
  const { csrf_token } = await (await call('auth/csrf', 200, { Cookie }, undefined, 'v1')).json();
  return { user, headers: { Cookie, 'X-CSRF-Token': csrf_token } };
}
const report = async (actor, section, query = '') =>
  getSection(await (await call('reports?section=' + section + query, 200, actor.headers)).json(), section);

try {
  for (const role of ['finance','academic']) {
    await sql("INSERT INTO users(id,email,display_name,password_hash,role_id) SELECT ?,?, ?,password_hash,? FROM users WHERE email='ceo@example.test'",
      [id(), 'report-' + role + '@example.test', 'Report ' + role, role]);
  }
  const emails = { ceo: 'ceo', admin: 'admin', teacher: 'teacher', finance: 'report-finance',
    academic: 'report-academic', admissions: 'admissions' };
  const actors = {};
  for (const [role, email] of Object.entries(emails)) actors[role] = await login(email + '@example.test');
  const expected = { ceo: ['admissions','academics','finance'], admin: ['admissions','academics','finance','identity'], teacher: ['teacher'],
    finance: ['finance'], academic: ['academics'], admissions: ['admissions'] };
  await call('dashboard', 401);
  for (const [role, keys] of Object.entries(expected)) {
    const response = await call('dashboard', 200, actors[role].headers);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual((await response.json()).sections.map(section => section.key), keys);
    if (!keys.includes('finance')) await call('reports?section=finance', 403, actors[role].headers);
  }
  await call('reports?section=teacher', 403, actors.teacher.headers);
  await call('dashboard?from=2026-12-02', 400, actors.ceo.headers);
  const manager = actors.ceo.headers, officer = actors.admissions.headers, finance = actors.finance.headers;
  const create = async (path, body, actor = manager, version = 'v1') =>
    (await call(path, 201, actor, body, version)).json();
  const program = await create('programs', { code: 'report-' + id().slice(0,8), name: 'Report program' });
  const programQuery = '&program_id=' + program.id;
  await call('reports?section=finance' + programQuery, 400, finance);
  const [room, room2] = await Promise.all(['Report class','Second class'].map(name =>
    create('classes', { name, program: program.id, kind: 'GROUP', capacity: 6 })));
  const periodQuery = '&from=' + period + '-01&to=' + today;
  assert.equal(metric(await report(actors.ceo, 'academics', programQuery), 'active_students'), 0);
  const lead = await create('leads', { contact: 'Fictional guardian', learner: 'Report learner', channel: 'report@example.test',
    program_id: program.id }, officer);
  const hidden = await create('leads', { contact: 'Outside scope', channel: 'outside@example.test', program_id: program.id });
  const cutoffDay = shiftDay(today, -1);
  const midnight = utc(today + 'T00:00');
  await sql("UPDATE leads SET created_at=?,status='CONTACTED' WHERE id=?", [new Date(+midnight - 1), hidden.id]);
  const current = await report(actors.ceo, 'admissions', programQuery + '&from=' + today + '&to=' + today);
  assert.equal(metric(current, 'new_leads'), 1);
  assert.equal(metric(await report(actors.ceo, 'admissions', programQuery + '&from=' + cutoffDay + '&to=' + cutoffDay), 'new_leads'), 1);
  assert.equal(metric(await report(actors.admissions, 'admissions', programQuery + '&from=' + cutoffDay + '&to=' + cutoffDay), 'new_leads'), 0);
  await sql("UPDATE leads SET status='TRIAL_ATTENDED',next_follow_up_at=? WHERE id=?", [new Date(), lead.id]);
  assert.equal(metric(await report(actors.admissions, 'admissions', programQuery), 'pending_followups'), 1);
  const enrollment = await create('leads/' + lead.id + '/convert', { class_id: room.id, starts: today }, officer);
  const enrollmentPath = 'enrollments/' + enrollment.id + '/place';
  await call(enrollmentPath, 200, officer, { class_id: room2.id, starts: shiftDay(today, 1) }, 'v1');
  let academic = await report(actors.ceo, 'academics', programQuery);
  assert.equal(metric(academic, 'active_students'), 1);
  assert.equal(metric(academic, 'active_classes'), 2);
  const [[enrollmentRow]] = await sql('SELECT student_id FROM enrollments WHERE id=?', [enrollment.id]);
  const secondProgram = await create('programs', { code: 'report-' + id().slice(0,8), name: 'Second report program' });
  const extraRoom = await create('classes', { name: 'Other class', program: secondProgram.id, kind: 'GROUP', capacity: 6 });
  await create('enrollments', { student_id: enrollmentRow.student_id, class_id: extraRoom.id, starts: today });
  assert.equal(metric(await report(actors.ceo, 'academics'), 'active_students'), 1);
  assert.equal(metric(await report(actors.academic, 'academics', programQuery + '&class_state=archived'), 'active_classes'), 0);
  const admissions = await report(actors.admissions, 'admissions', programQuery + periodQuery);
  assert.equal(metric(admissions, 'converted'), 1);
  assert.equal(metric(admissions, 'conversion_rate'), 100);
  assert.equal(metric(admissions, 'pending_followups'), 0);
  const teacher = actors.teacher.user.id;
  const tomorrow = shiftDay(today, 1);
  await create('classes/' + room.id + '/assignments', { teacher_id: teacher, starts: today });
  const { sessions: [ownSession] } = await create('sessions', { class_id: room.id, starts: tomorrow + 'T10:00', ends: tomorrow + 'T11:00' });
  const otherTeacher = id();
  await sql("INSERT INTO users(id,email,display_name,password_hash,role_id) SELECT ?,?, ?,password_hash,'teacher' FROM users WHERE id=?",
    [otherTeacher, 'outside-teacher@example.test', 'Outside teacher', teacher]);
  await sql('INSERT INTO teachers(id,user_id,display_name) VALUES (?,?,?)', [otherTeacher,otherTeacher,'Outside teacher']);
  await create('classes/' + room2.id + '/assignments', { teacher_id: otherTeacher, starts: today });
  const { sessions: [otherSession] } = await create('sessions', { class_id: room2.id, starts: tomorrow + 'T10:00', ends: tomorrow + 'T11:00' });
  const scheduledTrial = await create('trials', { lead_id: hidden.id, teacher_id: teacher,
    starts: utc(tomorrow + 'T12:00').toISOString(), ends: utc(tomorrow + 'T13:00').toISOString() });
  const teacherDashboard = getSection(await (await call('dashboard', 200, actors.teacher.headers)).json(), 'teacher');
  assert.deepEqual(teacherDashboard.queues.find(q => q.key === 'sessions').rows.map(row => row.id), [ownSession]);
  assert.deepEqual(teacherDashboard.queues.find(q => q.key === 'trials').rows.map(row => [row.id,row.label]), [[scheduledTrial.id,'trial']]);
  await call('sessions/' + ownSession, 200, actors.teacher.headers, undefined, 'v1');
  await call('sessions/' + otherSession, 404, actors.teacher.headers, undefined, 'v1');
  const tomorrowReport = await report(actors.ceo, 'academics', programQuery + '&from=' + tomorrow + '&to=' + tomorrow);
  assert.deepEqual(tomorrowReport.charts.find(c => c.key === 'class_trend').rows, [{ label: tomorrow, value: 2 }]);
  await sql("INSERT INTO trials(id,lead_id,teacher_id,starts_at,ends_at,status,request_key,fingerprint,created_by) VALUES (?,?,?,?,?,'completed',?,?,?)",
    [id(),lead.id,teacher,midnight,new Date(+midnight+3600000),Buffer.alloc(32,17),Buffer.alloc(32,18),actors.ceo.user.id]);
  assert.equal(metric(await report(actors.admissions, 'admissions', programQuery + periodQuery), 'trial_attendance_rate'), 100);

  await create('tuition-plans', { program_id: program.id, currency: 'VND', amount: '100', valid_from: period + '-01' }, finance, 'v2');
  const invoice = await create('invoices', { enrollment_id: enrollment.id, currency: 'VND', period, due_on: shiftDay(today, 5) }, finance, 'v2');
  await call('invoices/' + invoice.id + '/issue', 200, finance, {});
  await sql('UPDATE invoices SET issued_at=?,due_on=? WHERE id=?', [new Date(+midnight - 2000), shiftDay(cutoffDay,-1), invoice.id]);
  const payment = (currency, amount) => create('payments', { payer_name: 'Fixture', method: 'cash', currency, amount, received_on: today }, finance, 'v2');
  const unconfirmed = await payment('VND', '250');
  const paid = await payment('VND', '40');
  const usd = await payment('USD', '0.25');
  const money = async (currency, filters = periodQuery) =>
    (await report(actors.finance, 'finance', filters + '&currency=' + currency)).by_currency[0];
  assert.equal((await money('VND')).collected, '0');
  await call('payments/' + paid.id + '/confirm', 200, finance, {});
  await call('payments/' + usd.id + '/confirm', 200, finance, {});
  assert.equal((await money('VND')).collected, '40');
  assert.equal((await money('VND')).outstanding, '100');
  assert.equal((await money('USD')).collected, '0.25');
  await create('payments/' + paid.id + '/allocations', { items: [{ invoice_id: invoice.id, amount: '40' }] }, finance, 'v2');
  assert.equal((await money('VND')).outstanding, '60');
  assert.equal((await money('VND')).allocated, '40');
  assert.equal((await money('VND')).unapplied, '0');
  const historical = await money('VND', '&from=' + cutoffDay + '&to=' + cutoffDay);
  assert.equal(historical.outstanding, '100');
  assert.equal(historical.collected, '0');
  assert.equal(historical.overdue, 1);
  const [[actual]] = await sql('SELECT SUM(amount) AS total FROM payments WHERE id IN (?,?) AND confirmed_at IS NOT NULL', [paid.id, unconfirmed.id]);
  assert.equal(actual.total, '40.00');
  console.log('B7 reporting smoke passed: role projections, date boundaries, CRM conversion, distinct enrollment, receipts and historical balances.');
} finally { await db.end(); }
