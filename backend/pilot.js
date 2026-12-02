import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './index.js';
import { serveFrontend } from './web-process.js';
import { databaseUrl, demoPassword, loadLocalEnv, openDatabase, programs, today } from './db.js';
import { exportSnapshot, loadRecords, readSnapshot, scratchDatabase } from './db-transfer.js';

loadLocalEnv();

const args = process.argv.slice(2);
if (args.length > 1 || args.length === 1 && args[0] !== '--serve') {
  throw new Error('Usage: npm run pilot [-- --serve]');
}

function readCsv(file, columns) {
  const source = readFileSync(new URL('../fixtures/pilot/' + file, import.meta.url), 'utf8').replace(/^\uFEFF/, '');
  const lines = source.trimEnd().split(/\r?\n/);
  assert.equal(lines.shift(), columns.join(','), 'Unexpected columns in ' + file);
  const keys = new Set();
  return lines.map((line, index) => {
    const tokens = /(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/gy;
    const cells = [];
    for (let match; (match = tokens.exec(line));) {
      cells.push(match[1]?.replaceAll('""', '"') ?? match[2]);
      if (!match[3]) break;
    }
    assert.equal(tokens.lastIndex, line.length, file + ' invalid CSV on row ' + (index + 2));
    assert.equal(cells.length, columns.length, file + ' wrong number of cells on row ' + (index + 2));
    assert.match(cells[0], /^[A-Z0-9]+$/);
    assert.ok(!keys.has(cells[0]), file + ' duplicate row code ' + cells[0]);
    keys.add(cells[0]);
    return Object.fromEntries(columns.map((column, i) => [column, cells[i]]));
  });
}

const roster = readCsv('roster.csv', ['student_code','student_name','guardian_code','guardian_name','email','fee_vnd','trial_start','trial_end']);
const lessons = readCsv('schedule.csv', ['lesson_code','day_offset','starts','ends','lesson_log',...roster.map(row => row.student_code)]);
const receipts = readCsv('payments.csv', ['payment_code','student_code','amount_vnd']);
assert.ok(roster.length && lessons.length && receipts.length);
const vnd = value => {
  assert.match(value, /^[1-9]\d{0,8}$/);
  return Number(value);
};
const sum = values => values.reduce((total, value) => total + value, 0);
const billed = sum(roster.map(row => vnd(row.fee_vnd)));
const collected = sum(receipts.map(row => vnd(row.amount_vnd)));
const expected = {
  students: roster.length, guardians: new Set(roster.map(row => row.guardian_code)).size,
  class_sessions: lessons.length, completed_sessions: lessons.filter(row => row.lesson_log).length,
  billed, collected, outstanding: billed - collected, payments: receipts.length
};

const date = today();
const period = date.slice(0, 7);
const on = offset => new Date(Date.parse(date + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
const slot = (day, start, end) => ({ starts: day + 'T' + start, ends: day + 'T' + end });
const root = fileURLToPath(new URL('../.runtime/pilot/', import.meta.url));
mkdirSync(root, { recursive: true });
const directory = mkdtempSync(join(root, date + '-'));
const batch = 'pilot-' + basename(directory);
const snapshot = join(directory, 'backup.json');
const group = 'class-demo';
const teacherId = 'teacher-demo';

async function listen(database, origin) {
  const app = await createApp({ demo:true, database, origin });
  try { await app.listen(0, '127.0.0.1'); }
  catch (error) { await app.close(); throw error; }
  return app;
}

function session(server) {
  const base = 'http://127.0.0.1:' + server.getHttpServer().address().port + '/api/v1';
  let cookie = '';
  async function request(method, path, body, status = 200, key) {
    const headers = { Cookie:cookie };
    if (method !== 'GET') headers['Content-Type'] = 'application/json';
    if (key) headers['Idempotency-Key'] = batch + ':' + key;
    const response = await fetch(base + path, { method, headers, body:method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const result = await response.json();
    assert.equal(response.status, status, method + ' ' + path + ' ' + JSON.stringify(result));
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return result;
  }
  return { request, login:email => request('POST','/auth/login',{ email,password:demoPassword }) };
}

async function workspace(server) {
  const guest = session(server);
  const rio = session(server);
  const sandy = session(server);
  const teacher = session(server);
  const finance = session(server);
  await Promise.all([
    rio.login('ceo@hoper.test'), sandy.login('academic@hoper.test'),
    teacher.login('teacher@hoper.test'), finance.login('finance@hoper.test')
  ]);
  return { guest, rio, sandy, teacher, finance };
}

async function loadRoster({ guest,rio,sandy,finance }) {
  await sandy.request('PATCH','/classes/' + group,{ name:'Lớp pilot mẫu',capacity:8 });
  const students = {};
  const guardians = {};
  for (const row of roster) {
    const code = row.student_code;
    const request = { contact:row.guardian_name,channel:row.email,learner:row.student_name,program:programs[0],source:batch };
    const lead = await guest.request('POST','/public/trial-requests',request,201,code);
    const replay = await guest.request('POST','/public/trial-requests',request,201,code);
    assert.equal(replay.reference, lead.reference);
    const trial = await rio.request('POST','/trials',{
      lead_id:lead.reference,teacher_id:teacherId,...slot(date,row.trial_start,row.trial_end)
    },201);
    await rio.request('PATCH','/trials/' + trial.id,{ action:'completed',version:1,outcome:'Dữ liệu diễn tập từ bộ CSV mẫu.' });
    const conversion = '/leads/' + lead.reference + '/convert';
    const enrollment = await rio.request('POST',conversion,{ guardian_id:guardians[row.guardian_code] },201);
    assert.equal((await rio.request('POST',conversion,{})).id,enrollment.id);
    const student = await rio.request('GET','/students/' + enrollment.student_id);
    const guardian = student.guardians[0].id;
    guardians[row.guardian_code] ??= guardian;
    assert.equal(guardians[row.guardian_code],guardian);
    await sandy.request('POST','/enrollments/' + enrollment.id + '/place',{ class_id:group },201);
    const invoice = await finance.request('POST','/invoices',{
      enrollment_id:enrollment.id,period,due_on:on(7),amount:vnd(row.fee_vnd)
    },201);
    await finance.request('POST','/invoices/' + invoice.id + '/issue',{});
    students[code] = { student_id:student.id,guardian_id:guardian,lead_id:lead.reference,enrollment_id:enrollment.id,invoice_id:invoice.id };
  }
  return { students,guardians };
}

async function loadSessions({ sandy,teacher }, students) {
  const mapped = {};
  for (const row of lessons) {
    assert.match(row.day_offset, /^\d{1,2}$/);
    const day = on(Number(row.day_offset));
    const result = await sandy.request('POST','/sessions',{
      class_id:group,...slot(day,row.starts,row.ends)
    },201,row.lesson_code);
    const target = result.sessions[0];
    mapped[row.lesson_code] = target;
    if (row.lesson_log) {
      const path = '/sessions/' + target;
      await teacher.request('PUT',path + '/attendance',{
        version:1,entries:roster.map(student => ({
          student_id:students[student.student_code].student_id,status:row[student.student_code]
        }))
      });
      const updated = await teacher.request('PUT',path + '/lesson-log',{ version:2,note:row.lesson_log });
      assert.equal(updated.status,'completed');
    }
  }
  return mapped;
}

async function loadReceipts({ finance }, students) {
  const mapped = {};
  for (const row of receipts) {
    assert.ok(students[row.student_code], 'Unknown student code ' + row.student_code);
    const input = {
      invoice_id:students[row.student_code].invoice_id,amount:vnd(row.amount_vnd),
      received_on:date,method:'transfer',reference:batch + '-' + row.payment_code
    };
    const result = await finance.request('POST','/payments',input,201,row.payment_code);
    const replay = await finance.request('POST','/payments',input,201,row.payment_code);
    assert.equal(result.payment.id,replay.payment.id);
    await finance.request('POST','/payments/' + result.payment.id + '/reconcile',{});
    mapped[row.payment_code] = result.payment.id;
  }
  return mapped;
}

async function publishSample(server, { sandy,teacher }, students) {
  const [first] = roster;
  const student = students[first.student_code];
  const rubric = await sandy.request('POST','/rubrics',{
    program:programs[0],title:'Tiêu chí pilot mẫu',criteria:['Giới thiệu bản thân']
  },201);
  await teacher.request('POST','/assessments',{
    student_id:student.student_id,rubric_id:rubric.id,criterion:0,score:3,assessed_on:date,evidence:'Minh chứng giả dùng trong diễn tập.'
  },201);
  const report = await teacher.request('POST','/parent-reports',{
    student_id:student.student_id,period,summary:'Học viên mẫu đã luyện phần giới thiệu bản thân.'
  },201);
  const route = '/parent-reports/' + report.id;
  await teacher.request('PATCH',route,{ action:'submit',version:1 });
  await sandy.request('PATCH',route,{ action:'approve',version:2 });
  await sandy.request('PATCH',route,{ action:'publish',version:3 });
  const family = '/parent-access/' + student.guardian_id;
  for (const row of roster.filter(row => row.guardian_code === first.guardian_code)) {
    await sandy.request('POST',family + '/verify',{ student_id:students[row.student_code].student_id,confirmed:true });
  }
  const parent = session(server);
  const invite = await sandy.request('POST',family + '/invite',{ email:first.email },201);
  await parent.request('POST','/auth/accept-invite',{ token:invite.invitePath.split('#')[1],password:demoPassword });
  await parent.login(first.email);
  const shared = '/parent/students/' + student.student_id + '/reports/' + report.id;
  assert.equal((await parent.request('GET',shared)).snapshot.assessments[0].score,3);
  await sandy.request('POST',family + '/revoke',{ student_id:student.student_id });
  await parent.request('GET',shared,null,404);
  await sandy.request('POST',family + '/verify',{ student_id:student.student_id,confirmed:true });
  assert.equal((await parent.request('GET',shared)).edition,1);
  return { route:shared,email:first.email };
}

async function reconcile(server, { guest,rio,finance,teacher }, mapping, shared) {
  const reports = await rio.request('GET','/reports?' + new URLSearchParams({ class_id:group,source:batch,from:period + '-01',to:date }));
  const { students,guardians,sessions,payments } = mapping;
  const groupView = await rio.request('GET','/classes/' + group);
  const invoices = await Promise.all(Object.values(students).map(item => finance.request('GET','/invoices/' + item.invoice_id)));
  const rosterRows = await Promise.all(Object.values(students).map(item => rio.request('GET','/students/' + item.student_id)));
  const sessionRows = await Promise.all(Object.values(sessions).map(target => teacher.request('GET','/sessions/' + target)));
  const paymentRows = invoices.flatMap(row => row.payments);
  const actual = {
    students:groupView.students.length,guardians:new Set(rosterRows.flatMap(row => row.guardians.map(item => item.id))).size,
    class_sessions:sessionRows.length,completed_sessions:sessionRows.filter(row => row.status === 'completed').length,
    billed:reports.finance.billed,collected:reports.finance.collected,outstanding:reports.finance.outstanding,payments:paymentRows.length
  };
  assert.deepEqual(actual,expected);
  assert.equal(reports.admissions.received,expected.students);
  assert.equal(reports.admissions.enrolled,expected.students);
  assert.deepEqual(new Set(paymentRows.map(row => row.id)),new Set(Object.values(payments)));
  assert.ok(paymentRows.every(row => Boolean(row.reconciled_at)));
  for (const row of roster) {
    const mapped = students[row.student_code];
    const student = rosterRows.find(item => item.id === mapped.student_id);
    const invoice = invoices.find(item => item.id === mapped.invoice_id);
    const paid = sum(receipts.filter(item => item.student_code === row.student_code).map(item => vnd(item.amount_vnd)));
    assert.equal(student.name,row.student_name);
    assert.deepEqual(student.guardians.map(guardian => guardian.id),[guardians[row.guardian_code]]);
    assert.equal(invoice.amount, vnd(row.fee_vnd));
    assert.equal(invoice.balance, vnd(row.fee_vnd) - paid);
  }
  for (const row of lessons) {
    const session = sessionRows.find(item => item.id === sessions[row.lesson_code]);
    assert.equal(session.starts,on(Number(row.day_offset)) + 'T' + row.starts);
    assert.equal(session.ends,on(Number(row.day_offset)) + 'T' + row.ends);
    assert.equal(session.lesson_log,row.lesson_log);
    if (row.lesson_log) {
      const actual = new Map(session.attendance.map(entry => [entry.student_id,entry.status]));
      for (const student of roster) assert.equal(actual.get(students[student.student_code].student_id),row[student.student_code]);
    }
  }
  await guest.request('GET',shared.route,null,401);
  const parent = session(server);
  await parent.login(shared.email);
  const report = await parent.request('GET',shared.route);
  assert.equal(report.snapshot.attendance.present,1);
  assert.equal(report.snapshot.assessments[0].score,3);
  return actual;
}

const pilotUrl = process.env.HOPER_MYSQL_PILOT_URL || databaseUrl('HOPER_MYSQL_TEST_URL');
const original = await scratchDatabase(pilotUrl, 'pilot');
let replica;
try {
  const source = await listen(original.url);
  let mapping;
  let shared;
  let before;
  try {
    const roles = await workspace(source);
    mapping = await loadRoster(roles);
    mapping.sessions = await loadSessions(roles, mapping.students);
    mapping.payments = await loadReceipts(roles, mapping.students);
    shared = await publishSample(source, roles, mapping.students);
    before = await reconcile(source, roles, mapping, shared);
    const store = await openDatabase(original.url);
    try { await exportSnapshot(store, snapshot); }
    finally { await store.close(); }
  } finally {
    await source.close();
  }

  replica = await scratchDatabase(pilotUrl, 'pilot');
  const restored = await openDatabase(replica.url);
  try { await loadRecords(restored, readSnapshot(snapshot)); }
  finally { await restored.close(); }

  const preview = await listen(replica.url, args[0] === '--serve' ? 'http://127.0.0.1:3004' : undefined);
  try {
    const after = await reconcile(preview, await workspace(preview), mapping, shared);
    assert.deepEqual(before, after);
    writeFileSync(join(directory, 'reconciliation.json'), JSON.stringify({
      batch, period, source:'fixtures/pilot', database:'mysql', expected, before, after, mapping,
      growth:{ report:shared.route, verified:true },
      rehearsal:{ replayed:['trial-request','enrollment','payment'], restored:true }
    }, null, 2) + '\n', { flag:'wx' });
    console.log(JSON.stringify({ batch, directory, database:'mysql', ...after }, null, 2));
    if (args[0] === '--serve') {
      console.log('Hoper Hub pilot: http://127.0.0.1:3004/login');
      console.log('Phụ huynh mẫu: ' + shared.email + ' (mật khẩu demo chung).');
      await serveFrontend({
        apiUrl:await preview.getUrl(), host:'127.0.0.1', port:3004, dev:true, distDir:'.next-pilot'
      });
    }
  } finally {
    await preview.close();
  }
} finally {
  await Promise.all([original.drop(), replica?.drop()]);
}
