import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from '../scripts/local-db.mjs';
import { localDay, shiftDay, utc } from '../dist/academic-time.js';

const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://localhost:3000');
const url = localDatabaseUrl();
const password = process.env.HOPER_DEV_PASSWORD;
const fixture = randomUUID().slice(0, 8);
const browserReference = process.env.HOPER_E2E_REFERENCE;
if (!password || new URL(url).pathname !== '/hoper_test' || origin.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname) || process.env.HOPER_TRIAL_DEMO !== '1') {
  throw new Error('Use fresh, isolated local hoper_test with HOPER_TRIAL_DEMO=1.');
}
if (browserReference !== undefined && !/^TR-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(browserReference)) {
  throw new Error('HOPER_E2E_REFERENCE must be the exact TR reference returned by the demo form.');
}
const db = await mysql.createConnection({ ...options.mysqlOptions(url), timezone: 'Z' });

async function request(path, { status = 200, actor, version = 'v1', method = 'GET', body, key = randomUUID() } = {}) {
  const response = await fetch(new URL('/api/' + version + '/' + path, origin), {
    method, headers: { ...actor?.headers, ...(method !== 'GET' && { Origin: origin.origin, 'Idempotency-Key': key }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  const result = await response.json();
  assert.equal(response.status, status, method + ' ' + path + ' (' + (result.code ?? 'ok') + ', request ' +
    response.headers.get('x-request-id') + ')');
  return { result, response };
}

async function login(email) {
  const { response, result } = await request('auth/login', { method: 'POST', body: { email, password } });
  const Cookie = response.headers.get('set-cookie').split(';')[0];
  const { result: csrf } = await request('auth/csrf', { actor: { headers: { Cookie } } });
  return { id: result.id, headers: { Cookie, 'X-CSRF-Token': csrf.csrf_token } };
}

const get = async (path, actor, version = 'v1', status = 200) => (await request(path, { actor, version, status })).result;
const write = async (path, actor, body, settings = {}) =>
  (await request(path, { actor, body, method: 'POST', status: 201, ...settings })).result;
const patch = (path, actor, body) => write(path, actor, body, { method: 'PATCH', status: 200 });
const put = (path, actor, body) => write(path, actor, body, { method: 'PUT', status: 200 });
const today = localDay();
const month = today.slice(0, 7);
const tomorrow = shiftDay(today, 1);
const studentName = 'Journey student ' + fixture;
const dashboard = actor => get('dashboard?from=' + today + '&to=' + today, actor, 'v2');
const metric = (report, section, key) => report.sections.find(row => row.key === section)?.metrics.find(row => row.key === key)?.value;
const vnd = report => report.sections.find(row => row.key === 'finance').by_currency.find(row => row.currency === 'VND');
const verifyToday = () => assert.equal(localDay(), today, 'Rerun: local midnight passed during the journey');

try {
  if (browserReference) {
    const [[row]] = await db.execute(
      "SELECT id,channel FROM leads WHERE reference=? AND source='WEBSITE' AND status='NEW' AND owner_id IS NULL AND created_at>=?",
      [browserReference, utc(today + 'T00:00')],
    );
    assert.ok(row?.channel.endsWith('@example.test'), 'Use an unassigned demo request from today with an @example.test email.');
  }
  // Use real account sessions, including a separately authorized finance role.
  // The random account only exists in this DB; authenticate it before sending any business mutations.
  const financeId = randomUUID();
  const financeEmail = 'journey-finance-' + fixture + '@example.test';
  await db.execute("INSERT INTO users(id,email,display_name,password_hash,role_id) SELECT ?,?,'Journey Finance',password_hash,'finance' FROM users WHERE email='ceo@example.test'",
    [financeId, financeEmail]);
  const finance = await login(financeEmail);
  assert.equal(finance.id, financeId, 'API and direct MySQL connection do not share the same fixture');
  const manager = await login('ceo@example.test');
  const officer = await login('admissions@example.test');
  const teacher = await login('teacher@example.test');
  const before = await dashboard(manager);
  const catalog = await get('public/config?locale=vi');
  const program = catalog.programs.find(row => row.slug === 'demo-trial').id;
  const classroom = await write('classes', manager, { name: 'Journey class ' + fixture, program, capacity: 4, kind: 'GROUP' });
  let reference = browserReference;
  if (!reference) {
    const intake = { program, contact: 'Journey guardian ' + fixture, channel: 'journey-' + fixture + '@example.test',
      locale: 'vi', consent_accepted: true, consent_version: catalog.consent_version };
    const key = randomUUID();
    const first = await write('public/trial-requests', undefined, intake, { key });
    assert.deepEqual(await write('public/trial-requests', undefined, intake, { key }), first);
    assert.deepEqual(Object.keys(first), ['reference']);
    reference = first.reference;
  }
  const matches = await get('leads?source=WEBSITE&q=' + encodeURIComponent(reference), manager);
  assert.equal(matches.total, 1);
  const [lead] = matches.items;
  assert.equal(lead.reference, reference);
  assert.equal(lead.status, 'NEW');
  await get('leads/' + lead.id, officer, 'v1', 404);
  await patch('leads/' + lead.id, manager, { assigned: officer.id });
  await patch('leads/' + lead.id, officer, { status: 'CONTACTED', note: 'Fictional journey consultation',
    next_follow_up_at: utc(tomorrow + 'T08:00').toISOString() });
  const trial = await write('trials', officer, { lead_id: lead.id, teacher_id: teacher.id,
    starts: utc(tomorrow + 'T09:00').toISOString(), ends: utc(tomorrow + 'T09:30').toISOString() });
  const teacherTrial = await get('trials/' + trial.id, teacher);
  for (const field of ['lead_id', 'contact_name', 'channel', 'outcome', 'feedback']) assert.ok(!(field in teacherTrial));
  // Advance only this fixture's slots to simulate time passage, not any outcome or business state.
  await db.execute('UPDATE trials SET starts_at=UTC_TIMESTAMP(3)-INTERVAL 2 HOUR,ends_at=UTC_TIMESTAMP(3)-INTERVAL 1 HOUR WHERE id=?', [trial.id]);
  await patch('trials/' + trial.id, officer, { action: 'complete', version: 1, outcome: 'Fictional placement result' });
  const conversion = { class_id: classroom.id, starts: today, student_name: studentName, relationship: 'guardian' };
  const conversionKey = randomUUID();
  const enrollment = await write('leads/' + lead.id + '/convert', officer, conversion, { key: conversionKey });
  assert.deepEqual(await write('leads/' + lead.id + '/convert', officer, conversion, { key: conversionKey }), enrollment);
  const { student_id: studentId } = enrollment;
  const [[people]] = await db.execute('SELECT guardian_id FROM lead_people WHERE lead_id=? AND student_id=?', [lead.id, studentId]);
  await write('classes/' + classroom.id + '/assignments', manager, { teacher_id: teacher.id, starts: today });
  const { sessions: [session] } = await write('sessions', manager,
    { class_id: classroom.id, starts: tomorrow + 'T10:00', ends: tomorrow + 'T11:00' });
  const sessionPath = 'sessions/' + session;
  const scheduled = await get(sessionPath, teacher);
  assert.deepEqual(scheduled.roster, [{ student_id: studentId, name: studentName }]);
  await write(sessionPath + '/attendance', teacher, { version: 1, entries: [] }, { method: 'PUT', status: 409 });
  verifyToday();
  const midnight = +utc(today + 'T00:00');
  const elapsed = Date.now() - midnight;
  await db.execute('UPDATE class_sessions SET starts_at=?,ends_at=? WHERE id=?',
    [new Date(midnight + Math.floor(elapsed / 4)), new Date(midnight + Math.floor(elapsed / 2)), session]);
  const mark = { student_id: studentId, status: 'PRESENT' };
  if (browserReference) {
    console.log(JSON.stringify({ stage: 'browser-attendance', lead: lead.id,
      teacherPath: '/teacher/schedule/' + session, studentName, financeEmail }));
    const until = Date.now() + 180000;
    let current;
    do {
      current = await get(sessionPath, teacher);
      if (current.attendance.length === 1 && current.note) break;
      await delay(1000);
    } while (Date.now() < until);
    assert.deepEqual(current.attendance, [mark], 'Browser attendance was not saved');
    assert.equal(current.note, 'Fictional journey lesson', 'Browser lesson note was not saved');
  } else {
    assert.deepEqual((await put(sessionPath + '/attendance', teacher, { version: 1, entries: [mark] })).attendance, [mark]);
    await put(sessionPath + '/lesson-log', teacher, { version: 2, note: 'Fictional journey lesson' });
  }
  await write(sessionPath + '/reschedule', manager, { version: 3, action: 'complete', reason: 'Fixture complete' }, { status: 200 });
  const v2 = { version: 'v2' };
  await get('invoices', teacher, 'v2', 403);
  await get('reports?section=finance', teacher, 'v2', 403);
  await get('classes', finance, 'v1', 403);
  await write('tuition-plans', finance, { program_id: program, currency: 'VND', amount: '1200000', valid_from: month + '-01' }, v2);
  const invoice = await write('invoices', finance, { enrollment_id: enrollment.id, period: month,
    currency: 'VND', due_on: shiftDay(today, 5) }, v2);
  await write('invoices/' + invoice.id + '/issue', finance, {}, { ...v2, status: 200 });
  const receipt = await write('payments', finance, { payer_guardian_id: people.guardian_id, method: 'cash',
    currency: 'VND', amount: '400000', received_on: today }, v2);
  const recorded = await dashboard(finance);
  assert.equal(vnd(recorded).collected, vnd(before)?.collected ?? '0');
  assert.equal(BigInt(vnd(recorded).outstanding) - BigInt(vnd(before)?.outstanding ?? '0'), 1200000n);
  await write('payments/' + receipt.id + '/confirm', finance, {}, { ...v2, status: 200 });
  const confirmed = await dashboard(finance);
  assert.equal(BigInt(vnd(confirmed).collected) - BigInt(vnd(recorded).collected), 400000n);
  assert.equal(vnd(confirmed).outstanding, vnd(recorded).outstanding);
  await write('payments/' + receipt.id + '/allocations', finance, { items: [{ invoice_id: invoice.id, amount: '400000' }] }, v2);
  verifyToday();
  const after = await dashboard(manager);
  assert.equal(BigInt(vnd(after).outstanding) - BigInt(vnd(recorded).outstanding), -400000n);
  assert.equal(vnd(after).collected, vnd(confirmed).collected);
  assert.equal(metric(after, 'admissions', 'new_leads') - metric(before, 'admissions', 'new_leads'), browserReference ? 0 : 1);
  assert.equal(metric(after, 'admissions', 'converted') - metric(before, 'admissions', 'converted'), 1);
  assert.equal(metric(after, 'academics', 'active_students') - metric(before, 'academics', 'active_students'), 1);
  assert.equal(metric(after, 'academics', 'active_classes') - metric(before, 'academics', 'active_classes'), 1);
  const [joined] = await db.execute(
    "SELECT l.reference,l.source,l.status AS lead_status,t.status AS trial_status,g.email,sg.is_primary,s.state,a.status AS attendance, " +
    "i.total,p.amount AS receipt,pa.amount AS allocation FROM leads l JOIN trials t ON t.lead_id=l.id " +
    "JOIN lead_people lp ON lp.lead_id=l.id JOIN students s ON s.id=lp.student_id JOIN guardians g ON g.id=lp.guardian_id " +
    "JOIN student_guardians sg ON sg.id=lp.link_id AND sg.student_id=s.id AND sg.guardian_id=g.id AND sg.ended_at IS NULL " +
    "JOIN enrollments e ON e.lead_id=l.id AND e.student_id=s.id JOIN memberships m ON m.enrollment_id=e.id " +
    "JOIN class_sessions cs ON cs.class_id=m.class_id JOIN attendance a ON a.session_id=cs.id AND a.student_id=s.id " +
    "JOIN invoices i ON i.enrollment_id=e.id JOIN payment_allocations pa ON pa.invoice_id=i.id " +
    "JOIN payments p ON p.id=pa.payment_id AND p.currency=i.currency AND p.payer_guardian_id=g.id " +
    "WHERE l.id=? AND p.id=? AND cs.id=? AND i.issued_at IS NOT NULL AND p.confirmed_at IS NOT NULL",
    [lead.id, receipt.id, session],
  );
  assert.equal(joined.length, 1);
  assert.deepEqual(joined[0], { reference, source: 'WEBSITE', lead_status: 'ENROLLED', trial_status: 'completed',
    email: lead.channel ?? (await get('leads/' + lead.id, manager)).channel, is_primary: 1, state: 'active',
    attendance: 'PRESENT', total: '1200000.00', receipt: '400000.00', allocation: '400000.00' });
  console.log(JSON.stringify({ stage: 'passed', mode: browserReference ? 'browser-and-api' : 'api', reference,
    leadId: lead.id, trialId: trial.id, enrollmentId: enrollment.id, sessionId: session, invoiceId: invoice.id,
    paymentId: receipt.id, currency: 'VND', invoiceTotal: '1200000', collected: '400000', outstanding: '800000' }));
} finally {
  await db.end();
}
