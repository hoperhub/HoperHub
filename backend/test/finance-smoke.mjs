import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from '../scripts/local-db.mjs';
import { localDay, shiftDay } from '../dist/academic-time.js';

const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://localhost:3000');
const url = localDatabaseUrl();
const password = process.env.HOPER_DEV_PASSWORD;
if (!password || new URL(url).pathname !== '/hoper_test' || origin.protocol !== 'http:'
  || !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) throw new Error('Use isolated hoper_test.');
const db = await mysql.createConnection(options.mysqlOptions(url));
const today = localDay();
const period = today.slice(0, 7);
const fixture = randomUUID().slice(0, 8);
const request = (path, method, session, body, key, version = 'v2') =>
  fetch(new URL('/api/' + version + '/' + path, origin), {
    method, headers: { ...session, ...(body && { Origin: origin.origin, 'Content-Type': 'application/json' }),
      ...(key && { 'Idempotency-Key': key }) },
    body: body && JSON.stringify(body),
  });
async function call(path, expected, session, body, key, method = body ? 'POST' : 'GET', version = 'v2') {
  const response = await request(path, method, session, body, key, version);
  const data = await response.json();
  assert.equal(response.status, expected, method + ' ' + path + ' ' + (data.code ?? 'ok'));
  return data;
}
async function login(email) {
  const res = await request('auth/login', 'POST', undefined, { email, password }, undefined, 'v1');
  assert.equal(res.status, 200);
  const Cookie = res.headers.get('set-cookie').split(';')[0];
  const { csrf_token } = await call('auth/csrf', 200, { Cookie }, undefined, undefined, 'GET', 'v1');
  return { Cookie, 'X-CSRF-Token': csrf_token };
}

try {
  await db.execute("INSERT INTO users(id,email,display_name,password_hash,role_id) SELECT ?,?, 'Finance Fixture',password_hash,'finance' FROM users WHERE email='ceo@example.test'",
    [randomUUID(), 'finance-' + fixture + '@example.test']);
  const manager = await login('ceo@example.test');
  const finance = await login('finance-' + fixture + '@example.test');
  const teacher = await login('teacher@example.test');
  const program = await call('programs', 201, manager, { name: 'Billing ' + fixture, code: 'billing-' + fixture }, undefined, 'POST', 'v1');
  const classroom = await call('classes', 201, manager, { name: 'Billing class', program: program.id, capacity: 10, kind: 'GROUP' }, undefined, 'POST', 'v1');
  async function enrollment(name) {
    const student = await call('students', 201, manager, { name }, undefined, 'POST', 'v1');
    return call('enrollments', 201, manager, { student_id: student.id, class_id: classroom.id, starts: today }, randomUUID(), 'POST', 'v1');
  }
  const [first, second, third] = await Promise.all([enrollment('Billing One'), enrollment('Billing Two'), enrollment('Billing Three')]);
  await call('invoices', 401);
  await call('invoices', 403, teacher);
  const plan = { program_id: program.id, currency: 'VND', amount: '1200000', valid_from: period + '-01' };
  await call('tuition-plans', 403, teacher, plan);
  assert.equal((await call('tuition-plans', 201, finance, plan)).amount, '1200000');
  assert.equal((await call('tuition-plans', 409, finance, plan)).code, 'PLAN_OVERLAP');
  await call('tuition-plans', 400, finance, { ...plan, amount: '120.01' });
  await call('tuition-plans', 201, finance, { ...plan, currency: 'USD', amount: '120.50' });
  const input = (enrollment, currency = 'VND') => ({ enrollment_id: enrollment.id, currency, period, due_on: shiftDay(today, 5) });
  const invoice = await call('invoices', 201, finance, input(first), randomUUID());
  const another = await call('invoices', 201, finance, input(second), randomUUID());
  const usd = await call('invoices', 201, finance, input(third, 'USD'), randomUUID());
  assert.equal((await call('invoices', 409, finance, input(first, 'USD'), randomUUID())).code, 'INVOICE_PERIOD_EXISTS');
  await call('invoices/' + invoice.id + '/discount', 403, finance, { amount: '100000', reason: 'Fixture' }, undefined, 'PUT');
  await call('invoices/' + invoice.id + '/discount', 200, manager, { amount: '100000', reason: 'Fixture approved' }, undefined, 'PUT');
  for (const entry of [invoice, another, usd]) await call('invoices/' + entry.id + '/issue', 200, finance, {}, randomUUID());
  let balance = await call('invoices/' + invoice.id, 200, finance);
  assert.equal(balance.total, '1100000');
  assert.equal(balance.balance_state, 'UNPAID');
  assert.equal(balance.items.find(row => row.kind === 'DISCOUNT').amount, '-100000');
  await call('invoices/' + invoice.id + '/discount', 409, manager, { amount: '1', reason: 'Too late' }, undefined, 'PUT');
  const receipt = { payer_name: 'Fictional payer', amount: '400000', currency: 'VND', method: 'transfer', reference: 'TEST-' + fixture, received_on: today };
  await call('payments', 403, teacher, receipt, randomUUID());
  await call('payments', 400, finance, receipt);
  await call('payments', 400, finance, { ...receipt, received_on: shiftDay(today, 1) }, randomUUID());
  const key = randomUUID();
  const [payment, duplicate] = await Promise.all([call('payments', 201, finance, receipt, key), call('payments', 201, finance, receipt, key)]);
  assert.deepEqual(duplicate, payment);
  assert.equal((await call('payments', 409, finance, { ...receipt, amount: '500000' }, key)).code, 'IDEMPOTENCY_CONFLICT');
  assert.equal((await call('payments', 409, finance, { ...receipt, reference: receipt.reference.toLowerCase() }, randomUUID())).code, 'PAYMENT_REFERENCE_EXISTS');
  const paymentPath = 'payments/' + payment.id;
  assert.equal((await call(paymentPath, 200, finance)).collected, '0');
  const single = (invoice, amount) => ({ items: [{ invoice_id: invoice.id, amount }] });
  await call(paymentPath + '/allocations', 409, finance, single(invoice, '400000'), randomUUID());
  await call(paymentPath + '/confirm', 403, teacher, {}, randomUUID());
  await call(paymentPath + '/confirm', 200, finance, {}, randomUUID());
  assert.equal((await call(paymentPath, 200, finance)).collected, '400000');
  assert.equal((await call('invoices/' + invoice.id, 200, finance)).outstanding, '1100000');
  const mixed = { items: [{ invoice_id: invoice.id, amount: '10' }, { invoice_id: usd.id, amount: '10' }] };
  assert.equal((await call(paymentPath + '/allocations', 409, finance, mixed, randomUUID())).code, 'CURRENCY_MISMATCH');
  assert.equal((await call(paymentPath, 200, finance)).unapplied, '400000');
  await call(paymentPath + '/allocations', 409, finance, single(invoice, '400001'), randomUUID());
  const batch = randomUUID();
  const allocation = await call(paymentPath + '/allocations', 201, finance, single(invoice, '400000'), batch);
  assert.deepEqual(await call(paymentPath + '/allocations', 201, finance, single(invoice, '400000'), batch), allocation);
  balance = await call('invoices/' + invoice.id, 200, finance);
  assert.equal(balance.balance_state, 'PARTIALLY_PAID');
  assert.equal(balance.outstanding, '700000');
  const past = shiftDay(today, -1);
  await db.execute('UPDATE invoices SET due_on=? WHERE id=?', [past, invoice.id]); // clock fixture only
  assert.equal((await call('invoices/' + invoice.id, 200, finance)).balance_state, 'OVERDUE');
  async function cash(currency, amount) {
    const row = await call('payments', 201, finance, { ...receipt, reference: undefined, method: 'cash', currency, amount }, randomUUID());
    await call('payments/' + row.id + '/confirm', 200, finance, {}, randomUUID());
    return row;
  }
  const racers = await Promise.all([cash('VND', '700000'), cash('VND', '700000')]);
  const race = await Promise.all(racers.map(row => request('payments/' + row.id + '/allocations', 'POST', finance, single(invoice, '700000'), randomUUID())));
  assert.deepEqual(race.map(row => row.status).sort(), [201, 409]);
  assert.equal((await race.find(row => row.status === 409).json()).code, 'ALLOCATION_LIMIT');
  balance = await call('invoices/' + invoice.id, 200, finance);
  assert.equal(balance.outstanding, '0');
  assert.equal(balance.balance_state, 'PAID');
  assert.equal(balance.allocations.length, 2);
  assert.ok(balance.history.some(event => event.action === 'discount_approved'));
  const usdPayment = await cash('USD', '120.50');
  await call('payments/' + usdPayment.id + '/allocations', 201, finance, single(usd, '120.50'), randomUUID());
  assert.equal((await call('invoices/' + usd.id, 200, finance)).outstanding, '0.00');
  const split = await cash('VND', '900000');
  const extra = await enrollment('Billing Four');
  const fourth = await call('invoices', 201, finance, input(extra), randomUUID());
  await call('invoices/' + fourth.id + '/issue', 200, finance, {}, randomUUID());
  const splitBatch = await call('payments/' + split.id + '/allocations', 201, finance,
    { items: [{ invoice_id: another.id, amount: '400000' }, { invoice_id: fourth.id, amount: '500000' }] }, randomUUID());
  assert.equal(splitBatch.items.length, 2);
  const [[persisted]] = await db.execute('SELECT COUNT(*) AS n,SUM(amount) AS total FROM payment_allocations WHERE invoice_id=?', [invoice.id]);
  assert.equal(persisted.total, '1100000.00');
  assert.equal(persisted.n, 2);
  assert.ok((await call('payments?currency=USD', 200, finance)).items.every(row => row.currency === 'USD'));
  console.log('B6 finance smoke passed: scoped writes, exact totals, recorded/confirmed separation, rollback, retries, partial/full/overdue and concurrent allocation.');
} finally {
  await db.end();
}
