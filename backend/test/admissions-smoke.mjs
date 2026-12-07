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
  throw new Error('CRM smoke requires a fresh local hoper_test fixture with the demo enabled.');
}

async function request(path, expected, method = 'GET', headers = {}, body) {
  const response = await fetch(new URL('/api/v1/' + path, origin), {
    method, headers: { ...headers, ...(body && { 'Content-Type': 'application/json', Origin: origin.origin }) },
    body: body && JSON.stringify(body),
  });
  const payload = await response.json();
  assert.equal(response.status, expected, method + ' ' + path + ' (' + (payload.code ?? 'ok') + ')');
  return payload;
}

async function signIn(role) {
  const res = await fetch(new URL('/api/v1/auth/login', origin), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin.origin },
    body: JSON.stringify({ email: role + '@example.test', password }),
  });
  assert.equal(res.status, 200);
  const actor = await res.json();
  const Cookie = res.headers.get('set-cookie').split(';')[0];
  const { csrf_token } = await request('auth/csrf', 200, 'GET', { Cookie });
  return { actor, headers: { Cookie, 'X-CSRF-Token': csrf_token } };
}

const db = await mysql.createConnection({ ...options.mysqlOptions(databaseUrl), timezone: 'Z' });
try {
  for (const [email, role] of [['other-admissions@example.test', 'admissions'], ['other-teacher@example.test', 'teacher']]) {
    await db.execute(
      'INSERT INTO users (id, email, display_name, password_hash, role_id) SELECT ?, ?, ?, password_hash, role_id FROM users WHERE email = ?',
      [randomUUID(), email, email.split('@')[0], role + '@example.test'],
    );
  }
  const { headers: manager } = await signIn('ceo');
  const { headers: admin } = await signIn('admin');
  const { actor: operator, headers: admissions } = await signIn('admissions');
  const { headers: otherAdmissions } = await signIn('other-admissions');
  const { actor: teacher, headers: teaching } = await signIn('teacher');
  const { headers: otherTeacher } = await signIn('other-teacher');
  await request('leads', 401);
  await request('leads', 200, 'GET', admin);
  await request('leads', 403, 'GET', teaching);
  const catalog = await request('public/config', 200);
  const program = catalog.programs[0].id;
  const { reference } = await request('public/trial-requests', 201, 'POST', { 'Idempotency-Key': randomUUID() }, {
    contact: 'Website CRM Fixture', channel: 'guardian-crm@example.test', program, locale: 'vi',
    consent_accepted: true, consent_version: catalog.consent_version,
  });
  const result = await request('leads?source=WEBSITE&limit=1&q=' + reference, 200, 'GET', manager);
  assert.equal(result.total, 1);
  assert.equal(result.limit, 1);
  const website = result.items[0];
  assert.equal(website.status, 'NEW');
  await request('leads?limit=101', 400, 'GET', manager);
  await request('leads?unexpected=1', 400, 'GET', manager);
  assert.equal((await request('leads?source=WEBSITE', 200, 'GET', admissions)).total, 0);
  await request('leads/' + website.id, 404, 'GET', admissions);
  await request('leads/' + website.id, 403, 'PATCH', { Cookie: manager.Cookie }, { note: 'No CSRF' });
  assert.equal((await request('leads/' + website.id, 409, 'PATCH', manager, { status: 'ENROLLED' })).code, 'INVALID_STATE');
  await request('leads/' + website.id, 200, 'PATCH', manager, { assigned: operator.id });
  await request('leads/' + website.id, 404, 'PATCH', otherAdmissions, { note: 'Outside scope' });
  await request('leads/' + website.id, 403, 'PATCH', admissions, { assigned: null });
  assert.equal((await request('leads?source=WEBSITE', 200, 'GET', admissions)).total, 1);
  const followUp = new Date(Date.now() + 3600000).toISOString();
  await request('leads/' + website.id, 200, 'PATCH', admissions, {
    status: 'CONTACTED', note: 'Fictional consultation', next_follow_up_at: followUp,
  });
  const touched = await request('leads/' + website.id, 200, 'GET', manager);
  assert.equal(touched.next_follow_up_at, followUp);
  assert.equal(touched.source, 'WEBSITE');
  assert.ok(touched.consented_at);
  assert.ok(touched.history.some(event => event.kind === 'lead.status' && event.from_status === 'NEW'
    && event.to_status === 'CONTACTED' && event.actor_id === operator.id));

  const internal = await request('leads', 201, 'POST', manager, {
    contact: 'Internal CRM Fixture', channel: 'internal-crm@example.test', source: 'REFERRAL', program_id: program,
  });
  await request('leads/' + internal.id, 200, 'PATCH', manager, {
    assigned: operator.id, learner: 'Fictional name', status: 'CONTACTED', note: 'Called fictional contact',
  });
  assert.equal((await request('leads?limit=1&page=2', 200, 'GET', admissions)).total, 2);
  const start = Date.now() + 86400000;
  const slot = (lead_id, starts = start) => ({ lead_id, teacher_id: teacher.id,
    starts: new Date(starts).toISOString(), ends: new Date(starts + 1800000).toISOString() });
  const key = randomUUID();
  // Distinct actors and distinct Leads compete for the same teacher lock.
  const attempts = await Promise.all([
    fetch(new URL('/api/v1/trials', origin), { method: 'POST',
      headers: { ...manager, Origin: origin.origin, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(slot(website.id)) }),
    fetch(new URL('/api/v1/trials', origin), { method: 'POST',
      headers: { ...admissions, Origin: origin.origin, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(slot(internal.id)) }),
  ]);
  assert.deepEqual(attempts.map(response => response.status).sort(), [201, 409]);
  const winnerIndex = attempts.findIndex(response => response.status === 201);
  assert.equal((await attempts[1 - winnerIndex].json()).code, 'SCHEDULE_CONFLICT');
  const trial = await attempts[winnerIndex].json();
  const winnerLead = winnerIndex === 0 ? website : internal;
  const otherLead = winnerIndex === 0 ? internal : website;
  const winnerHeaders = winnerIndex === 0 ? manager : admissions;
  assert.equal((await request('trials', 201, 'POST', { ...winnerHeaders, 'Idempotency-Key': key }, slot(winnerLead.id))).id, trial.id);
  assert.equal((await request('trials', 409, 'POST', { ...winnerHeaders, 'Idempotency-Key': key }, slot(winnerLead.id, start + 3600000))).code, 'IDEMPOTENCY_CONFLICT');
  assert.equal((await request('leads/' + otherLead.id, 200, 'GET', manager)).status, 'CONTACTED');
  const second = await request('trials', 201, 'POST', { ...manager, 'Idempotency-Key': randomUUID() }, slot(otherLead.id, start + 1800000));
  assert.equal((await request('trials/' + trial.id, 409, 'PATCH', manager, {
    version: 2, action: 'reschedule', starts: slot(winnerLead.id).starts, ends: slot(winnerLead.id).ends,
  })).code, 'VERSION_CONFLICT');
  assert.equal((await request('trials/' + trial.id, 409, 'PATCH', manager, {
    version: 1, action: 'reschedule', starts: slot(otherLead.id, start + 1800000).starts, ends: slot(otherLead.id, start + 1800000).ends,
  })).code, 'SCHEDULE_CONFLICT');
  const moved = await request('trials/' + trial.id, 200, 'PATCH', manager, {
    version: 1, action: 'reschedule', starts: slot(winnerLead.id, start + 3600000).starts, ends: slot(winnerLead.id, start + 3600000).ends,
  });
  assert.equal(moved.version, 2);
  const projection = await request('trials/' + trial.id, 200, 'GET', teaching);
  for (const field of ['lead_id', 'contact_name', 'channel', 'outcome', 'feedback']) assert.ok(!(field in projection));
  await request('trials/' + trial.id, 404, 'GET', otherTeacher);
  await request('trials/' + trial.id, 404, 'GET', otherAdmissions);
  await request('trials/' + trial.id, 403, 'PATCH', teaching, { version: 2, action: 'cancel' });
  await request('trials/' + trial.id, 409, 'PATCH', manager, { version: 2, action: 'complete', outcome: 'Too early' });
  // Set synthetic trial times in the past so the outcome checks do not need a wall-clock sleep.
  for (const item of [trial, second]) {
    await db.execute('UPDATE trials SET starts_at = UTC_TIMESTAMP(3) - INTERVAL 2 HOUR, ends_at = UTC_TIMESTAMP(3) - INTERVAL 1 HOUR WHERE id = ?', [item.id]);
  }
  await request('trials/' + trial.id, 200, 'PATCH', manager, { version: 2, action: 'complete', outcome: 'Attended', feedback: 'Synthetic feedback' });
  await request('trials/' + second.id, 200, 'PATCH', manager, { version: 1, action: 'mark_absent' });
  const before = await request('leads/' + winnerLead.id, 200, 'GET', manager);
  assert.equal(before.status, 'TRIAL_ATTENDED');
  assert.equal(before.conversion, 'READY_FOR_PEOPLE');
  await request('leads/' + winnerLead.id + '/convert', 404, 'POST', manager, { student_id: randomUUID() });
  assert.deepEqual(await request('leads/' + winnerLead.id, 200, 'GET', manager), before);
  assert.ok(before.history.some(event => event.kind === 'trial.reschedule' && event.details.before.starts !== event.details.after.starts));
  assert.equal((await request('leads/' + otherLead.id, 200, 'GET', manager)).status, 'NO_SHOW');
  const rebook = await request('trials', 201, 'POST', { ...manager, 'Idempotency-Key': randomUUID() }, slot(otherLead.id));
  await request('trials/' + rebook.id, 200, 'PATCH', manager, { version: 1, action: 'cancel', outcome: 'Synthetic cancellation' });
  await request('leads/' + otherLead.id, 200, 'PATCH', manager, { close: 'Synthetic closure' });
  assert.equal((await request('leads/' + otherLead.id, 200, 'GET', manager)).status, 'LOST');
  console.log('B3 regression passed: M2 intake, scoped CRM, concurrent trial conflict, replay, reschedule, outcome and retained history.');
} finally {
  await db.end();
}
