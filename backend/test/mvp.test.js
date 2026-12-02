import test from 'node:test';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { createApi, HttpError } from '../api.js';
import { openDatabase, bootstrap, demoPassword, programs, today, schemaVersion, loadLocalEnv, databaseUrl } from '../db.js';

import { exportSnapshot, loadRecords, readSnapshot, scratchDatabase } from '../db-transfer.js';
import { readLegacy } from '../import-sqlite.js';

loadLocalEnv();
const testUrl = databaseUrl('HOPER_MYSQL_TEST_URL');

async function testStore(t) {
  const scratch = await scratchDatabase(testUrl, 'test');
  let store;
  try { store = await openDatabase(scratch.url); }
  catch (error) { await scratch.drop(); throw error; }
  t.after(async () => {
    await store.close();
    await scratch.drop();
  });
  return store;
}

async function fixture(t) {
  const store = await testStore(t);
  await bootstrap(store, { demo: true });
  const api = createApi(store, { origin: 'https://hoper.test', secure: true, demo: true });

  function client(ip) {
    let cookie = '';
    async function request(method, path, body, expected = 200, extras = {}) {
      const req = Readable.from(method === 'GET' ? [] : [Buffer.from(JSON.stringify(body || {}))]);
      req.method = method;
      req.headers = { 'content-type': 'application/json', origin: 'https://hoper.test', cookie, ...extras };
      req.socket = { remoteAddress: ip };
      const res = { setHeader(name, value) {
        if (name === 'Set-Cookie') {
          assert.match(value, /HttpOnly; SameSite=Lax;.*Secure/);
          cookie = value.split(';')[0];
        }
      } };
      let result;
      try { result = await api(req, res, new URL('/api/v1' + path, 'https://hoper.test')); }
      catch (error) {
        if (!(error instanceof HttpError)) throw error;
        result = { status: error.status, body: { code: error.code, message: error.message } };
      }
      assert.ok([expected].flat().includes(result.status), method + ' ' + path + ': ' + result.status + ' ' + JSON.stringify(result.body));
      return JSON.parse(JSON.stringify(result.body));
    }
    return { request, login: (name, password = demoPassword) => request('POST', '/auth/login', { email: name + '@hoper.test', password }) };
  }
  return { client, store, tick:api.tick };
}

const payload = {
  contact: 'Người liên hệ mẫu', channel: '+84 912 345 678', learner: 'Học viên mẫu',
  program: programs[0], source: 'pilot'
};
const key = value => ({ 'idempotency-key': value });
const dateAfter = days => new Date(Date.parse(today()) + days * 86400000).toISOString().slice(0, 10);
const slot = (on, start = '17:30', end = '18:30') => ({ starts: on + 'T' + start, ends: on + 'T' + end });

test('Public request → admissions → class → attendance → installments → report', async t => {
  const { client, store } = await fixture(t);
  const guest = client('public');
  const ceo = client('rio');
  const sandy = client('sandy');
  const instructor = client('mai');
  const tuition = client('finance');
  const operator = client('admissions');
  await Promise.all([ceo.login('ceo'), sandy.login('academic'), instructor.login('teacher'), tuition.login('finance'), operator.login('admissions')]);

  await guest.request('GET', '/leads', null, 401);
  assert.equal((await guest.request('POST', '/public/trial-requests', payload, 403, { ...key('cross-origin'), origin: 'https://other.test' })).code, 'FORBIDDEN');
  await guest.request('POST', '/public/trial-requests', { ...payload, channel: 'nope' }, 400, key('invalid'));
  const requests = await Promise.all([
    guest.request('POST', '/public/trial-requests', payload, 201, key('trial-1')),
    guest.request('POST', '/public/trial-requests', { ...payload, channel: '0912345678' }, 201, key('trial-2'))
  ]);
  const lead = requests[0].reference;
  assert.deepEqual(requests, [{ reference: lead }, { reference: lead }]);
  assert.deepEqual(await guest.request('POST', '/public/trial-requests', payload, 201, key('trial-1')), { reference: lead });
  await guest.request('POST', '/public/trial-requests', { ...payload, learner: 'Học viên khác' }, 409, key('trial-1'));
  assert.notEqual((await guest.request('POST', '/public/trial-requests', { ...payload, learner: 'Học viên khác' }, 201, key('sibling'))).reference, lead);
  assert.equal((await ceo.request('GET', '/leads?q=' + encodeURIComponent(payload.learner))).total, 1);
  assert.equal((await ceo.request('GET', '/leads/' + lead)).source, 'pilot');

  await operator.request('PATCH', '/leads/' + lead, { assigned: 'admissions', note: 'Hẹn học thử' });
  await operator.request('POST', '/leads/' + lead + '/convert', {}, 409);
  const trial = await operator.request('POST', '/trials', { lead_id: lead, teacher_id: 'teacher-demo', ...slot(today(), '09:00', '10:00') }, 201);
  await operator.request('PATCH', '/trials/' + trial.id, {
    action: 'reschedule', version: 1, teacher_id: 'teacher-demo', ...slot(today(), '10:00', '11:00')
  });
  const teacherTrial = await instructor.request('GET', '/trials/' + trial.id);
  assert.equal(teacherTrial.learner, payload.learner);
  assert.equal(teacherTrial.lead_id, undefined);
  assert.equal(teacherTrial.starts, today() + 'T10:00');
  await operator.request('PATCH', '/trials/' + trial.id, { action: 'completed', version: 2, outcome: 'Phù hợp chương trình' });
  const conversion = '/leads/' + lead + '/convert';
  const enrollment = await operator.request('POST', conversion, {}, 201);
  assert.equal((await operator.request('POST', conversion, {})).id, enrollment.id);
  const student = await operator.request('GET', '/students/' + enrollment.student_id);
  assert.equal(student.guardians[0].name, payload.contact);
  await sandy.request('POST', '/enrollments/' + enrollment.id + '/place', { class_id: 'class-demo' }, 201);
  await instructor.request('GET', '/students/' + student.id, null, 403);
  assert.deepEqual((await instructor.request('GET', '/classes/class-demo')).students, [{ id: student.id, name: student.name }]);

  const series = await sandy.request('POST', '/sessions', { class_id: 'class-demo', weeks: 3, ...slot(today(), '00:01', '00:02') }, 201, key('series'));
  assert.equal(series.sessions.length, 3);
  const [first, second, third] = series.sessions.map(value => '/sessions/' + value);
  await sandy.request('POST', '/sessions', { class_id: 'class-demo', ...slot(today(), '00:01', '00:02') }, 409, key('overlap'));
  await sandy.request('POST', second + '/reschedule', { version: 1, ...slot(dateAfter(8)), reason: 'Đổi buổi thứ hai' });
  assert.equal((await instructor.request('GET', third)).starts, dateAfter(14) + 'T00:01');
  assert.equal((await sandy.request('GET', second + '/history')).items[0].reason, 'Đổi buổi thứ hai');
  await sandy.request('POST', third + '/reschedule', { version: 1, action: 'cancel', reason: 'Nghỉ' });
  const makeup = await sandy.request('POST', third + '/makeup', slot(dateAfter(15)), 201);
  assert.equal((await instructor.request('GET', '/sessions/' + makeup.id)).makeup_for, series.sessions[2]);

  await instructor.request('PUT', first + '/attendance', { version: 1, entries: [{ student_id: 'other', status: 'present' }] }, 400);
  const entries = [{ student_id: student.id, status: 'present' }];
  const results = await Promise.all([
    instructor.request('PUT', first + '/attendance', { version: 1, entries }, [200,409]),
    instructor.request('PUT', first + '/attendance', { version: 1, entries: [] }, [200,409])
  ]);
  assert.equal(results.filter(row => row.code === 'STALE_VERSION').length, 1);
  let attendance = results.find(row => row.version === 2);
  assert.ok(attendance);
  if (results[0].code === 'STALE_VERSION') {
    attendance = await instructor.request('PUT', first + '/attendance', { version: attendance.version, entries });
  }
  const lesson = await instructor.request('PUT', first + '/lesson-log', { version: attendance.version, note: 'Thực hành giới thiệu' });
  assert.equal(lesson.status, 'completed');
  assert.deepEqual((await instructor.request('GET', first)).attendance, entries);
  const sandyReport = await sandy.request('GET', '/reports');
  assert.equal(sandyReport.academic.present, 1);
  assert.equal(sandyReport.finance, undefined);
  assert.equal(sandyReport.admissions, undefined);

  const invoice = await tuition.request('POST', '/invoices', { enrollment_id: enrollment.id, period: today().slice(0, 7), due_on: dateAfter(14), amount: 1000000 }, 201);
  assert.equal(invoice.status, 'draft');
  await tuition.request('POST', '/invoices/' + invoice.id + '/issue', {});
  const base = { invoice_id: invoice.id, received_on: today(), method: 'transfer' };
  const transfer1 = { ...base, amount: 400000, reference: 'TRANSFER-01' };
  const firstPayment = await tuition.request('POST', '/payments', transfer1, 201, key('payment-1'));
  assert.equal(firstPayment.balance, 600000);
  assert.equal((await tuition.request('POST', '/payments', transfer1, 201, key('payment-1'))).payment.id, firstPayment.payment.id);
  assert.equal((await tuition.request('POST', '/payments', { ...transfer1, reference: 'transfer-01' }, 201, key('payment-new-key'))).payment.id, firstPayment.payment.id);
  await tuition.request('POST', '/payments', { ...base, amount: 600001, reference: 'BAD' }, 409, key('payment-over'));
  const lastPayment = await tuition.request('POST', '/payments', { ...base, amount: 600000, reference: 'TRANSFER-02' }, 201, key('payment-2'));
  assert.equal(lastPayment.balance, 0);
  const reconciled = await tuition.request('POST', '/payments/' + lastPayment.payment.id + '/reconcile', {});
  assert.ok(reconciled.reconciled_at);
  const final = await ceo.request('GET', '/invoices/' + invoice.id);
  assert.equal(final.status, 'paid');
  assert.equal(final.balance, 0);
  const report = await ceo.request('GET', '/reports?class_id=class-demo&source=pilot');
  assert.equal(report.admissions.enrolled, 1);
  assert.equal(report.finance.billed, 1000000);
  assert.equal(report.finance.collected, 1000000);
  assert.equal(report.finance.outstanding, 0);
  assert.deepEqual(report.finance.payments.items.map(row => row.amount).sort(), [400000, 600000]);
  assert.equal((await store.get('SELECT COUNT(*) AS total FROM enrollments')).total, 1);
});

test('Invitation, scoped access, substitute and immediate session revocation', async t => {
  const { client } = await fixture(t);
  const admin = client('admin');
  const sandy = client('sandy');
  const teacher = client('mai');
  const newcomer = client('other-teacher');
  await Promise.all([admin.login('admin'), sandy.login('academic'), teacher.login('teacher')]);

  assert.equal((await admin.request('GET', '/classes', null, 403)).code, 'FORBIDDEN');
  await teacher.request('PATCH', '/users/teacher', { role: 'ceo' }, 403);
  await admin.request('PATCH', '/users/admin', { role: 'ceo' }, 403);
  const invite = await admin.request('POST', '/users', { email: 'other@hoper.test', name: 'Giáo viên thứ hai', role: 'teacher' }, 201);
  const secret = invite.invitePath.split('#')[1];
  const password = randomBytes(24).toString('hex');
  await newcomer.request('POST', '/auth/accept-invite', { token: secret, password });
  await newcomer.request('POST', '/auth/accept-invite', { token: secret, password }, 404);
  await newcomer.login('other', password);
  await newcomer.request('GET', '/classes/class-demo', null, 403);
  const lesson = (await sandy.request('POST', '/sessions', { class_id: 'class-demo', ...slot(today()) }, 201, key('local-schedule'))).sessions[0];
  await newcomer.request('GET', '/sessions/' + lesson, null, 403);
  await newcomer.request('PUT', '/sessions/' + lesson + '/lesson-log', { version: 1, note: 'not assigned' }, 403);
  const teachers = (await sandy.request('GET', '/teachers')).items;
  const substitute = teachers.find(item => item.name === 'Giáo viên thứ hai').id;
  await sandy.request('POST', '/sessions/' + lesson + '/reschedule', { action: 'substitute', version: 1, teacher_id: substitute, reason: 'Lịch dạy thay' });
  await teacher.request('GET', '/sessions/' + lesson, null, 403);
  await newcomer.request('GET', '/sessions/' + lesson);
  await newcomer.request('GET', '/classes/class-demo', null, 403);
  await admin.request('PATCH', '/users/' + invite.user.id, { state: 'locked' });
  await newcomer.request('GET', '/auth/me', null, 401);
  await newcomer.request('POST', '/auth/login', { email: 'other@hoper.test', password }, 401);
  await teacher.request('POST', '/auth/logout', {});
  await teacher.request('GET', '/auth/me', null, 401);
  const actions = (await admin.request('GET', '/audit')).items.map(row => row.action);
  assert.ok(actions.includes('user.updated') && actions.includes('session.substitute'));
});

test('Capacity and one membership at a time survive simultaneous placements', async t => {
  const { client, store } = await fixture(t);
  const rio = client('rio');
  await rio.login('ceo');
  const first = 'enrollment-a';
  const second = 'enrollment-b';
  await store.transaction(async () => {
    await store.run('UPDATE classes SET capacity=1 WHERE id=?', 'class-demo');
    for (const enrollment of [first, second]) {
      await store.run('INSERT INTO leads(id,contact,channel,learner,program,availability,source,created,fingerprint) VALUES (?,?,?,?,?,?,?,?,?)',
        enrollment, 'Demo', 'test@hoper.test', 'Demo', programs[0], '', 'test', new Date().toISOString(), enrollment);
      await store.run('INSERT INTO students VALUES (?,?)', enrollment, enrollment);
      await store.run('INSERT INTO enrollments VALUES (?,?,?,?,?)', enrollment, enrollment, enrollment, programs[0], today());
    }
  });
  const group = { class_id: 'class-demo' };
  const placements = await Promise.all([
    rio.request('POST', '/enrollments/' + first + '/place', group, [201,409]),
    rio.request('POST', '/enrollments/' + second + '/place', group, [201,409])
  ]);
  assert.equal(placements.filter(row => row.id).length, 1);
  const winner = placements[0].id ? first : second;
  assert.equal((await store.get('SELECT COUNT(*) AS count FROM memberships')).count, 1);
  const other = await rio.request('POST', '/classes', { name: 'Lớp chuyển', capacity: 2, program: programs[0] }, 201);
  await rio.request('POST', '/enrollments/' + winner + '/place', { class_id: other.id, starts: dateAfter(1) }, 201);
  const spans = await store.all('SELECT class_id,starts,ends FROM memberships ORDER BY starts');
  assert.equal(spans[0].ends, spans[1].starts);
  assert.equal(spans[1].class_id, other.id);
});

test('MySQL snapshot restores source records on a new schema and retains foreign key integrity', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'hoper-backup-'));
  const snapshot = join(temp, 'backup.json');
  const database = await testStore(t);
  const restored = await testStore(t);
  try {
    await bootstrap(database, { demo: true });
    await database.run('INSERT INTO scale_documents VALUES (?,?,?,?,?,?)', 'proof', 'ceo', 'proof.pdf', 'application/pdf', Buffer.from('file'), 'sha');
    await exportSnapshot(database, snapshot);
    await loadRecords(restored, readSnapshot(snapshot));
    assert.equal((await restored.get('SELECT COUNT(*) AS count FROM users')).count, 6);
    assert.equal((await restored.get('SELECT name FROM classes WHERE id=?', 'class-demo')).name, 'Lớp thử nghiệm');
    assert.equal((await restored.get('SELECT contents FROM scale_documents')).contents.toString(), 'file');
    await assert.rejects(restored.run("INSERT INTO invites VALUES ('invalid','missing-user',100)"), { code:'ER_NO_REFERENCED_ROW_2' });
    await assert.rejects(loadRecords(restored, readSnapshot(snapshot)), /new, empty/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test('Growth from rubric and coaching to approved report, Challenge Club and scoped parent portal', async t => {
  const { client, store } = await fixture(t);
  const guest = client('growth-public');
  const sandy = client('growth-sandy');
  const teacher = client('growth-teacher');
  const parent = client('growth-parent');
  await Promise.all([sandy.login('academic'), teacher.login('teacher')]);
  const admissions = client('growth-rio');
  await admissions.login('ceo');

  async function enroll(learner, trialOn, guardian) {
    const lead = (await guest.request('POST', '/public/trial-requests', { ...payload, learner }, 201, key(learner))).reference;
    const trial = await admissions.request('POST', '/trials', { lead_id: lead, teacher_id: 'teacher-demo', ...slot(trialOn, '10:00', '11:00') }, 201);
    await admissions.request('PATCH', '/trials/' + trial.id, { action: 'completed', version: 1, outcome: 'Phù hợp' });
    return admissions.request('POST', '/leads/' + lead + '/convert', { guardian_id: guardian }, 201);
  }

  const first = await enroll('Học viên Growth A', today());
  const profile = await sandy.request('GET', '/students/' + first.student_id);
  const guardianId = profile.guardians[0].id;
  const second = await enroll('Học viên Growth B', dateAfter(1), guardianId);
  const other = await enroll('Học viên Growth C', dateAfter(2));
  await sandy.request('POST', '/enrollments/' + first.id + '/place', { class_id: 'class-demo' }, 201);
  const student = first.student_id;
  const rubricBody = { program: programs[0], title: 'Tiêu chí thử nghiệm', criteria: ['Diễn đạt ý kiến'] };
  await teacher.request('POST', '/rubrics', rubricBody, 403);
  const rubric = await sandy.request('POST', '/rubrics', rubricBody, 201);
  const assessment = { student_id: student, rubric_id: rubric.id, criterion: 0, assessed_on: today(), score: 3, evidence: 'EVIDENCE_PRIVATE' };
  await teacher.request('POST', '/assessments', { ...assessment, student_id: other.student_id }, 403);
  await teacher.request('POST', '/assessments', assessment, 201);
  await sandy.request('POST', '/rubrics', { ...rubricBody, criteria: ['Trình bày ý kiến'] }, 201);
  await teacher.request('POST', '/assessments', assessment, 409);
  const records = await teacher.request('GET', '/assessments?student_id=' + student);
  assert.equal(records.items[0].rubric_version, 1);
  assert.equal(records.items[0].criterion_name, 'Diễn đạt ý kiến');

  const coaching = await teacher.request('POST', '/coaching-sessions', { student_id: student, teacher_id: 'teacher-demo', ...slot(today()) }, 201);
  await sandy.request('POST', '/sessions', { class_id: 'class-demo', ...slot(today()) }, 409, key('overlap-coaching'));
  await teacher.request('PATCH', '/coaching-sessions/' + coaching.id,
    { action: 'completed', version: 1, note: 'COACH_NOTE_PRIVATE', goal: 'COACH_GOAL_PRIVATE' });
  const series = await sandy.request('POST', '/sessions', { class_id: 'class-demo', ...slot(today(), '15:00', '16:00') }, 201, key('growth-class'));
  await store.transaction(async () => {
    await store.run("INSERT INTO users SELECT 'coach-test','coach@hoper.test','Coaching QA','teacher',password,'active' FROM users WHERE id='teacher'");
    await store.run("INSERT INTO teachers VALUES ('coach-test','coach-test','Coaching QA')");
  });
  const alternate = { student_id: student, teacher_id: 'coach-test' };
  assert.equal((await sandy.request('POST', '/coaching-sessions', {
    ...alternate, ...slot(today(), '15:30','16:30')
  },409)).code, 'SCHEDULE_CONFLICT');
  const later = await sandy.request('POST', '/coaching-sessions', {
    ...alternate, ...slot(today(), '16:00','16:30')
  },201);
  assert.equal((await sandy.request('PATCH', '/coaching-sessions/' + later.id, {
    action:'reschedule',version:1,...slot(today(), '15:30','16:00')
  },409)).code, 'SCHEDULE_CONFLICT');
  assert.equal((await sandy.request('POST', '/sessions', {
    class_id:'class-demo', ...slot(today(), '16:15','16:25')
  },409,key('student-coaching-overlap'))).code,'SCHEDULE_CONFLICT');
  assert.equal((await sandy.request('POST', '/sessions/' + series.sessions[0] + '/reschedule', {
    action:'reschedule',version:1,reason:'Lịch QA',...slot(today(), '16:15','16:25')
  },409)).code,'SCHEDULE_CONFLICT');
  await sandy.request('POST', '/coaching-sessions', {
    student_id:second.student_id,teacher_id:'coach-test',...slot(today(), '15:15','15:45')
  },201);
  assert.equal((await sandy.request('POST', '/enrollments/' + second.id + '/place', {
    class_id:'class-demo',starts:today()
  },409)).code,'SCHEDULE_CONFLICT');
  await teacher.request('PUT', '/sessions/' + series.sessions[0] + '/attendance', { version: 1, entries: [{ student_id: student, status: 'present' }] });

  const family = '/parent-access/' + guardianId;
  await sandy.request('POST', family + '/invite', { email: 'parent-growth@hoper.test' }, 409);
  await sandy.request('POST', family + '/verify', { student_id: student }, 400);
  await sandy.request('POST', family + '/verify', { student_id: other.student_id, confirmed: true }, 404);
  await teacher.request('POST', family + '/verify', { student_id: student, confirmed: true }, 403);
  for (const child of [student, second.student_id]) {
    await sandy.request('POST', family + '/verify', { student_id: child, confirmed: true });
  }
  const invite = await sandy.request('POST', family + '/invite', { email: 'parent-growth@hoper.test' }, 201);
  const password = randomBytes(24).toString('hex');
  await parent.request('POST', '/auth/accept-invite', { token: invite.invitePath.split('#')[1], password });
  assert.equal((await parent.login('parent-growth', password)).role, 'parent');
  const children = await parent.request('GET', '/parent/students');
  assert.deepEqual(new Set(children.items.map(item => item.id)), new Set([student, second.student_id]));
  const child = '/parent/students/' + student;
  await parent.request('GET', '/parent/students/' + other.student_id, null, 404);
  await parent.request('GET', '/growth-records/' + student, null, 403);
  await parent.request('GET', '/dashboard', null, 403);

  const reportInput = { student_id: student, period: today().slice(0, 7), summary: 'Nhận xét đã chọn để gửi gia đình' };
  const report = await teacher.request('POST', '/parent-reports', reportInput, 201);
  const internal = '/parent-reports/' + report.id;
  const published = child + '/reports/' + report.id;
  const preview = await sandy.request('GET', internal);
  assert.equal(preview.snapshot.attendance.present, 1);
  assert.equal(preview.snapshot.coaching_completed, 1);
  assert.equal(preview.snapshot.assessments[0].score, 3);
  await parent.request('GET', published, null, 404);
  await sandy.request('PATCH', internal, { action: 'publish', version: 1 }, 409);
  await teacher.request('PATCH', internal, { action: 'submit', version: 1 });
  await teacher.request('PATCH', internal, { action: 'approve', version: 2 }, 403);
  await sandy.request('PATCH', internal, { action: 'approve', version: 1 }, 409);
  await sandy.request('PATCH', internal, { action: 'approve', version: 2 });
  await parent.request('GET', published, null, 404);
  await sandy.request('PATCH', internal, { action: 'publish', version: 3 });
  await sandy.request('PATCH', internal, { action: 'edit', version: 4, summary: 'Thay nội dung cũ' }, 409);
  const next = await teacher.request('POST', '/parent-reports', { ...reportInput, summary: 'Bản kế tiếp' }, 201);
  assert.equal((await teacher.request('GET', '/parent-reports/' + next.id)).edition, 2);
  await parent.request('GET', child + '/reports/' + next.id, null, 404);
  await parent.request('GET', '/parent/students/' + second.student_id + '/reports/' + report.id, null, 404);
  const shared = await parent.request('GET', published);
  assert.equal(shared.summary, reportInput.summary);
  assert.deepEqual(shared.snapshot, preview.snapshot);

  const event = await sandy.request('POST', '/challenges', { title: 'Speak Up', description: 'Thực hành kể chuyện', event_on: today() }, 201);
  const activity = '/challenges/' + event.id;
  await sandy.request('POST', activity + '/participants', { action: 'add', student_id: student, version: 1 });
  await sandy.request('PATCH', activity, { action: 'complete', version: 2 }, 409);
  await sandy.request('POST', activity + '/participants', { action: 'result', student_id: student, result: 'completed', note: 'RESULT_PRIVATE', version: 2 });
  await sandy.request('PATCH', activity, { action: 'complete', version: 3 });
  const award = await sandy.request('POST', activity + '/achievements', {
    student_id: student, title: 'Brave to Try', milestone: 'Kể được câu chuyện ngắn', evidence: 'AWARD_PRIVATE'
  }, 201);
  assert.equal((await parent.request('GET', child)).challenges.length, 0);
  await sandy.request('PATCH', activity, { action: 'publish', version: 4 });
  assert.equal((await parent.request('GET', child)).achievements.length, 0);
  await sandy.request('POST', '/achievements/' + award.id + '/publish', {});
  const portal = await parent.request('GET', child);
  assert.equal(portal.schedule[0].class_name, 'Lớp thử nghiệm');
  assert.equal(portal.attendance[0].attendance, 'present');
  assert.equal(portal.reports.length, 1);
  assert.equal(portal.challenges[0].title, 'Speak Up');
  assert.equal(portal.achievements[0].title, 'Brave to Try');
  assert.doesNotMatch(JSON.stringify({ portal, shared }), /_PRIVATE/);
  const passport = await teacher.request('GET', '/growth-records/' + student);
  assert.equal(passport.assessments[0].evidence, 'EVIDENCE_PRIVATE');
  assert.equal(passport.coaching[0].goal, 'COACH_GOAL_PRIVATE');
  assert.equal(passport.achievements[0].evidence, 'AWARD_PRIVATE');

  await admissions.request('PATCH','/notification-policies/report',{ audience:'parent',enabled:true,channel:'inbox',hours:0 });
  await admissions.request('PATCH','/notification-policies/tuition',{ audience:'parent',enabled:true,channel:'inbox',hours:48 });
  const tuition = await admissions.request('POST','/invoices',{
    enrollment_id:first.id,period:today().slice(0,7),due_on:dateAfter(1),amount:350000
  },201);
  await admissions.request('POST','/invoices/' + tuition.id + '/issue',{});
  await admissions.request('POST','/notification-jobs/process',{});
  assert.deepEqual(new Set((await parent.request('GET','/inbox')).items.map(item => item.title)),
    new Set(['Báo cáo đã công bố','Học phí đến hạn']));

  await store.transaction(async () => {
    await store.run('DELETE FROM student_guardians WHERE student_id=? AND guardian_id=?', student, guardianId);
    await store.run('INSERT INTO student_guardians VALUES (?,?)', student, guardianId);
  });
  await parent.request('GET', child, null, 404);
  assert.equal((await parent.request('GET','/inbox')).total,0);
  await sandy.request('POST', family + '/verify', { student_id: student, confirmed:true });
  assert.equal((await parent.request('GET','/inbox')).total,2);

  await sandy.request('POST', family + '/revoke', { student_id: student });
  assert.deepEqual((await parent.request('GET', '/parent/students')).items.map(item => item.id), [second.student_id]);
  await parent.request('GET', child, null, 404);
  await parent.request('GET', published, null, 404);
  await parent.request('GET', '/parent/students/' + second.student_id);
});

test('Legacy SQLite import preserves accounts, relations, audit and idempotency under MySQL', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'hoper-legacy-'));
  const filename = join(temp, 'mvp.sqlite');
  try {
    const original = new DatabaseSync(filename);
    try {
      original.exec(readFileSync(new URL('../001-mvp.sql', import.meta.url), 'utf8'));
      original.exec(`
        PRAGMA user_version=1;
        INSERT INTO users VALUES ('admin','admin@hoper.test','Admin','admin',NULL,'invited');
        INSERT INTO invites VALUES ('sample-token','admin',100);
        INSERT INTO audit(actor,action,target,at) VALUES ('admin','sample','admin','2026-01-01');
        INSERT INTO students VALUES ('student','Học viên cũ');
        INSERT INTO guardians VALUES ('guardian','Phụ huynh cũ','email@example.test');
        INSERT INTO student_guardians VALUES ('student','guardian');
        INSERT INTO requests VALUES ('trial-request','old-key','fingerprint','target');
      `);
    } finally { original.close(); }
    const migrated = await testStore(t);
    await loadRecords(migrated, readLegacy(filename));
    assert.equal((await migrated.get('SELECT MAX(version) AS version FROM schema_migrations')).version, schemaVersion);
    assert.equal(await migrated.get('SELECT user_id FROM invites'), undefined);
    assert.equal((await migrated.get('SELECT actor FROM audit')).actor, 'admin');
    assert.equal((await migrated.get('SELECT student_id FROM student_guardians')).student_id, 'student');
    assert.equal((await migrated.get('SELECT request_key FROM requests')).request_key, 'old-key');
    await migrated.run("INSERT INTO users VALUES ('parent','parent@hoper.test','Parent','parent',NULL,'invited')");
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test('Scale protects receipts and reconciles approved expenses and payroll by source session', async t => {
  const { client, store } = await fixture(t);
  const preparer = client('finance');
  const reviewer = client('ceo');
  const unrelated = client('academic');
  await Promise.all([preparer.login('finance'),reviewer.login('ceo'),unrelated.login('academic')]);

  const proof = { filename:'receipt.pdf',media_type:'application/pdf',contents:Buffer.from('%PDF-1.4\nTest receipt\n%%EOF').toString('base64') };
  await unrelated.request('POST','/expense-documents',proof,403);
  await preparer.request('POST','/expense-documents',{...proof,contents:Buffer.from('text').toString('base64')},400);
  const doc = await preparer.request('POST','/expense-documents',proof,201);
  assert.equal((await preparer.request('POST','/expense-documents',proof)).id,doc.id);
  await reviewer.request('GET','/expense-documents/' + doc.id,null,403);
  const createExpense = { title:'Học liệu lớp',category:'Học liệu',incurred_on:today(),amount:125000,document_id:doc.id };
  await reviewer.request('POST','/expenses',createExpense,403,key('wrong-doc'));
  const expense = await preparer.request('POST','/expenses',createExpense,201,key('expense-1'));
  assert.equal((await preparer.request('POST','/expenses',createExpense,201,key('expense-1'))).id,expense.id);
  assert.equal((await reviewer.request('GET','/expense-documents/' + doc.id)).contents,proof.contents);
  const endpoint = '/approvals/' + expense.id;
  const state = (action,version,fields = {}) => ({ kind:'expense',action,version,...fields });
  await preparer.request('POST',endpoint,state('submit',1,{ approver:'finance' }),400);
  await preparer.request('POST',endpoint,state('submit',1,{ approver:'ceo' }));
  await preparer.request('POST',endpoint,state('approve',2,{ reason:'Tự duyệt' }),403);
  await unrelated.request('POST',endpoint,state('approve',2,{ reason:'Ngoài quyền' }),403);
  const financeRoute = '/finance-periods?period=' + today().slice(0,7);
  assert.equal((await reviewer.request('GET',financeRoute)).expenses,0);
  await reviewer.request('POST',endpoint,state('return',2,{ reason:'Đối chiếu lại số tiền' }));
  await preparer.request('PATCH','/expenses/' + expense.id,{ ...createExpense,amount:150000,version:3 });
  await preparer.request('POST',endpoint,state('submit',4,{ approver:'ceo' }));
  await reviewer.request('POST',endpoint,state('approve',5,{ reason:'Khớp chứng từ' }));
  const receipt = await reviewer.request('GET','/expenses/' + expense.id);
  assert.deepEqual(receipt.decisions.map(decision => decision.action),['approve','submit','return','submit']);
  assert.equal((await reviewer.request('GET',financeRoute)).expenses,150000);
  await preparer.request('PATCH','/expenses/' + expense.id,{ ...createExpense,version:6 },409);

  const [year,month] = today().split('-').map(Number);
  const payrollMonth = new Date(Date.UTC(year,month-2,1)).toISOString().slice(0,7);
  await store.transaction(async () => {
    await store.run("INSERT INTO users VALUES ('sub-user','sub@hoper.test','Giáo viên thay','teacher',NULL,'locked')");
    await store.run("INSERT INTO teachers VALUES ('sub-teacher','sub-user','Giáo viên thay')");
    await store.run("UPDATE assignments SET starts=? WHERE class_id='class-demo'",payrollMonth + '-01');
    for (const [id,day,state,substitute,makeup] of [
      ['payroll-cancelled','03','cancelled',null,null],
      ['payroll-regular','04','completed',null,null],
      ['payroll-makeup','05','completed','sub-teacher','payroll-cancelled'],
      ['payroll-scheduled','06','scheduled',null,null]
    ]) {
      const from = payrollMonth + '-' + day + 'T09:00:00.000Z';
      const to = payrollMonth + '-' + day + 'T10:30:00.000Z';
      await store.run('INSERT INTO class_sessions(id,class_id,original_start,starts,ends,substitute,makeup_for,status) VALUES (?,?,?,?,?,?,?,?)',
        id,'class-demo',from,from,to,substitute,makeup,state);
    }
  });

  const rate = { teacher_id:'teacher-demo',starts:payrollMonth + '-01',basis:'session',amount:200000 };
  await preparer.request('POST','/teacher-rates',rate,403);
  await reviewer.request('POST','/teacher-rates',rate,201);
  await preparer.request('POST','/payroll',{ period:payrollMonth },409);
  await reviewer.request('POST','/teacher-rates',{ ...rate,teacher_id:'sub-teacher',basis:'hour',amount:180000 },201);
  const payroll = await preparer.request('POST','/payroll',{ period:payrollMonth },201);
  assert.equal((await preparer.request('POST','/payroll',{ period:payrollMonth })).id,payroll.id);
  const payrollUrl = '/payroll/' + payroll.id;
  let salary = await preparer.request('GET',payrollUrl);
  assert.deepEqual(salary.lines.map(line => [line.session_id,line.kind,line.teacher_id,line.amount]),[
    ['payroll-makeup','substitute+makeup','sub-teacher',270000],['payroll-regular','regular','teacher-demo',200000]
  ]);
  assert.equal(salary.total,470000);
  salary = await preparer.request('POST',payrollUrl + '/adjustments',{
    version:salary.version,session_id:'payroll-makeup',delta:30000,reason:'Phụ cấp học bù'
  });
  const wrong = await preparer.request('POST',payrollUrl + '/adjustments',{
    version:salary.version,session_id:'payroll-regular',delta:50000,reason:'Điều chỉnh nháp'
  });
  salary = await preparer.request('POST',payrollUrl + '/void-adjustment',{
    version:wrong.version,adjustment_id:wrong.adjustments.find(entry => entry.delta === 50000).id,reason:'Bỏ điều chỉnh nháp'
  });
  assert.equal(salary.total,500000);
  const reviewPayroll = '/approvals/' + payroll.id;
  await preparer.request('POST',reviewPayroll,{ kind:'payroll',action:'submit',version:salary.version,approver:'ceo' });
  await reviewer.request('POST',reviewPayroll,{ kind:'payroll',action:'approve',version:salary.version + 1,reason:'Đã đối chiếu cả hai buổi' });
  assert.equal((await reviewer.request('GET','/finance-periods?period=' + payrollMonth)).payroll,500000);
  await preparer.request('POST',payrollUrl + '/refresh',{ version:salary.version + 2 },409);
});

test('Scale retries notifications and calendar exports without duplicate deliveries or calendar records', async t => {
  const { client, store, tick } = await fixture(t);
  const ceo = client('ceo');
  const teacher = client('teacher');
  await Promise.all([ceo.login('ceo'),teacher.login('teacher')]);
  const start = new Date(Date.now() + 2 * 3600000).toISOString();
  const end = new Date(Date.now() + 3 * 3600000).toISOString();
  await store.run("INSERT INTO class_sessions(id,class_id,original_start,starts,ends) VALUES ('scale-session','class-demo',?,?,?)",start,start,end);
  await teacher.request('GET','/notification-jobs',null,403);
  await ceo.request('PATCH','/notification-policies/lesson',{ audience:'teacher',enabled:true,channel:'sandbox',hours:24 });
  await ceo.request('PATCH','/integrations/sandbox',{ available:false });
  const first = await ceo.request('POST','/notification-jobs/process',{});
  assert.deepEqual(first,{ created:1,sent:0,failed:1 });
  assert.equal((await ceo.request('POST','/notification-jobs/process',{})).failed,0);
  const job = (await ceo.request('GET','/notification-jobs?state=failed')).items[0];
  assert.match(job.last_error,/gián đoạn/);
  const initial = await ceo.request('POST','/integrations/calendar',{ source_id:'scale-session' },201);
  assert.equal(initial.state,'failed');
  assert.equal((await store.get('SELECT COUNT(*) AS total FROM sandbox_calendar')).total,0);

  await ceo.request('PATCH','/integrations/sandbox',{ available:true });
  const jobUrl = '/notification-jobs/' + job.id;
  await ceo.request('POST',jobUrl + '/retry',{});
  await ceo.request('POST',jobUrl + '/retry',{});
  const delivered = await ceo.request('GET',jobUrl);
  assert.deepEqual(delivered.history.map(entry => entry.outcome),['sent','failed']);
  assert.equal(delivered.attempts,2);
  const retryUrl = '/integrations/' + initial.id + '/retry';
  const sent = await ceo.request('POST',retryUrl,{});
  assert.equal(sent.state,'synced');
  assert.equal((await ceo.request('POST',retryUrl,{})).attempts,2);
  assert.equal((await ceo.request('POST','/integrations/calendar',{ source_id:'scale-session' })).id,initial.id);
  assert.equal((await store.get('SELECT COUNT(*) AS total FROM sandbox_calendar')).total,1);
  const confirmation = (await ceo.request('GET','/integrations/' + initial.id)).confirmation;

  const moved = new Date(Date.now() + 4 * 3600000).toISOString();
  const movedEnd = new Date(Date.now() + 5 * 3600000).toISOString();
  await store.run("UPDATE class_sessions SET starts=?,ends=? WHERE id='scale-session'",moved,movedEnd);
  assert.equal((await ceo.request('POST',retryUrl,{})).state,'superseded');
  const next = await ceo.request('POST','/integrations/calendar',{ source_id:'scale-session' },201);
  assert.notEqual(next.id,initial.id);
  assert.equal((await ceo.request('GET','/integrations/' + next.id)).confirmation.provider_event_id,confirmation.provider_event_id);
  assert.equal((await store.get('SELECT COUNT(*) AS total FROM sandbox_calendar')).total,1);

  await ceo.request('PATCH','/notification-policies/lesson',{ audience:'teacher',enabled:true,channel:'inbox',hours:24 });
  assert.equal((await ceo.request('POST','/notification-jobs/process',{})).sent,1);
  assert.equal((await ceo.request('POST','/notification-jobs/process',{})).sent,0);
  const inbox = await teacher.request('GET','/inbox');
  assert.equal(inbox.total,1);
  await ceo.request('POST','/inbox/' + inbox.items[0].id + '/read',{},403);
  await teacher.request('POST','/inbox/' + inbox.items[0].id + '/read',{});
  assert.ok((await teacher.request('GET','/inbox')).items[0].read_at);

  const past = new Date(Date.now() - 2 * 3600000).toISOString();
  const pastEnd = new Date(Date.now() - 3600000).toISOString();
  const memberStart = dateAfter(-1);
  const trialStart = new Date(Date.now() + 8 * 3600000).toISOString();
  const trialEnd = new Date(Date.now() + 9 * 3600000).toISOString();
  await store.transaction(async () => {
    await store.run("INSERT INTO leads(id,contact,channel,learner,program,availability,source,created,fingerprint) VALUES ('scale-lead','Mẫu','test@hoper.test','Mẫu',?,'','pilot',?,'scale-lead')",
      programs[0],past);
    await store.run("INSERT INTO students VALUES ('scale-student','Học viên mẫu')");
    await store.run("INSERT INTO enrollments VALUES ('scale-enrollment','scale-student','scale-lead',?,?)",programs[0],memberStart);
    await store.run("INSERT INTO memberships VALUES ('scale-membership','scale-enrollment','class-demo',?,NULL)",memberStart);
    await store.run("UPDATE assignments SET starts=? WHERE class_id='class-demo'",memberStart);
    await store.run("INSERT INTO class_sessions(id,class_id,original_start,starts,ends) VALUES ('scale-missing','class-demo',?,?,?)",past,past,pastEnd);
    await store.run("INSERT INTO trials(id,lead_id,teacher_id,starts,ends) VALUES ('scale-trial','scale-lead','teacher-demo',?,?)",trialStart,trialEnd);
  });
  await ceo.request('PATCH','/notification-policies/trial',{ audience:'teacher',enabled:true,channel:'inbox',hours:24 });
  await ceo.request('PATCH','/notification-policies/attendance',{ audience:'teacher',enabled:true,channel:'inbox',hours:0 });
  assert.deepEqual(await tick(),{ created:2,sent:2,failed:0 });
  assert.deepEqual(await tick(),{ created:0,sent:0,failed:0 });
  assert.deepEqual(new Set((await teacher.request('GET','/inbox')).items.map(entry => entry.title)),
    new Set(['Buổi học sắp diễn ra','Buổi học còn thiếu điểm danh','Lịch học thử']));
});

test('Overdue lessons include earlier dates, exclude future and completed lessons, and honor period filters', async t => {
  const { client, store } = await fixture(t);
  const sandy = client('academic');
  const teacher = client('teacher');
  await Promise.all([sandy.login('academic'), teacher.login('teacher')]);
  const old = dateAfter(-3);
  const recent = dateAfter(-1);
  const upcoming = dateAfter(1);
  await store.transaction(async () => {
    await store.run("UPDATE assignments SET starts=? WHERE class_id='class-demo'", old);
    await store.run("INSERT INTO classes VALUES ('other-class','Lớp khác',?,8)", programs[0]);
    for (const [id, cls, day, status] of [
      ['old-overdue','class-demo',old,'scheduled'],
      ['recent-overdue','class-demo',recent,'scheduled'],
      ['other-overdue','other-class',recent,'scheduled'],
      ['future','class-demo',upcoming,'scheduled'],
      ['completed','class-demo',recent,'completed'],
      ['cancelled','class-demo',recent,'cancelled']
    ]) {
      const from = new Date(day + 'T09:00+07:00').toISOString();
      const until = new Date(day + 'T10:00+07:00').toISOString();
      await store.run('INSERT INTO class_sessions(id,class_id,original_start,starts,ends,status) VALUES (?,?,?,?,?,?)',id,cls,from,from,until,status);
    }
  });
  assert.deepEqual((await sandy.request('GET','/sessions?incomplete=true')).items.map(row => row.id),
    ['other-overdue','recent-overdue','old-overdue']);
  assert.deepEqual((await teacher.request('GET','/sessions?incomplete=true')).items.map(row => row.id),
    ['recent-overdue','old-overdue']);
  const interval = '?class_id=class-demo&from=' + recent + '&to=' + recent;
  const schedule = await sandy.request('GET','/sessions' + interval + '&incomplete=true');
  assert.deepEqual(schedule.items.map(row => row.id), ['recent-overdue']);
  assert.equal((await sandy.request('GET','/reports' + interval)).academic.incomplete, schedule.total);
  await sandy.request('GET','/sessions?incomplete=true&from=' + upcoming + '&to=' + old,null,400);
});
