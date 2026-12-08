import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from '../scripts/local-db.mjs';

const origin = new URL(process.env.HOPER_ORIGIN ?? 'http://localhost:3000');
const databaseUrl = localDatabaseUrl();
if (process.env.HOPER_TRIAL_DEMO !== '1' || new URL(databaseUrl).pathname !== '/hoper_test'
    || origin.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) {
  throw new Error('Use a fresh local hoper_test database and enable trial demo.');
}

const request = (path, options) => fetch(new URL(path, origin), { redirect: 'manual', ...options });
const api = '/api/v1/public';
const catalog = await (await request(api + '/config?locale=vi')).json();
assert.equal(catalog.accepting_trials, true);
const program = catalog.programs.find(item => item.code === 'demo-trial');
assert.ok(program);
const pages = ['', '/about', '/programs', '/programs/' + program.slug, '/hoper-method',
  '/learning-experience', '/teachers', '/trial', '/contact', '/privacy'];
for (const locale of ['vi', 'en']) {
  for (const page of pages) {
    const response = await request('/' + locale + page);
    assert.equal(response.status, 200, locale + page);
    assert.match(await response.text(), new RegExp('<div class="public-site" lang="' + locale + '"'));
  }
}
assert.equal((await request('/fr')).status, 404);
assert.equal((await request('/vi/unknown')).status, 404);
assert.equal((await request('/en/programs/missing')).status, 404);
assert.equal((await request(api + '/config?locale=fr')).status, 400);

const token = randomUUID();
const contact = 'guardian-' + token + '@example.test';
const body = {
  contact: 'Fixture Guardian', channel: contact, learner: 'Fixture Learner One',
  program: program.id, locale: 'vi', consent_accepted: true, consent_version: catalog.consent_version,
};
const submit = (payload, key = randomUUID(), originHeader = origin.origin) => request(api + '/trial-requests', {
  method: 'POST', headers: { Origin: originHeader, 'Content-Type': 'application/json', 'Idempotency-Key': key },
  body: JSON.stringify(payload),
});
assert.equal((await submit(body, token, 'https://invalid.example')).status, 403);
assert.equal((await submit({ ...body, source: 'OTHER' })).status, 400);
assert.equal((await submit({ ...body, consent_accepted: false })).status, 400);
assert.equal((await submit({ ...body, consent_version: 'old' })).status, 400);
assert.equal((await submit({ ...body, channel: 'invalid' })).status, 400);
assert.equal((await submit({ ...body, program: randomUUID() })).status, 400);
assert.equal((await submit(body, '')).status, 400);

const pair = await Promise.all([submit(body, token), submit(body, token)]);
for (const response of pair) assert.equal(response.status, 201);
const [first, replay] = await Promise.all(pair.map(response => response.json()));
assert.deepEqual(first, replay);
assert.deepEqual(Object.keys(first), ['reference']);
const mismatch = await submit({ ...body, learner: 'Fixture Learner Two' }, token);
assert.equal(mismatch.status, 409);
assert.equal((await mismatch.json()).code, 'IDEMPOTENCY_CONFLICT');
const second = await submit({ ...body, learner: 'Fixture Learner Two', locale: 'en' });
assert.equal(second.status, 201);
const secondReference = (await second.json()).reference;
assert.notEqual(first.reference, secondReference);

let throttled;
for (let tries = 0; tries <= 10; tries++) {
  const retry = await submit(body, token);
  if (retry.status === 429) {
    throttled = retry;
    break;
  }
  assert.equal(retry.status, 201);
  assert.deepEqual(await retry.json(), first);
}
assert.ok(throttled);
assert.ok(Number(throttled.headers.get('retry-after')) > 0);

const db = await mysql.createConnection(options.mysqlOptions(databaseUrl));
try {
  const [rows] = await db.execute(
    'SELECT reference, source, status, program_id, consent_version, consented_at, owner_id FROM leads WHERE channel = ?',
    [contact],
  );
  assert.equal(rows.length, 2);
  assert.deepEqual(new Set(rows.map(row => row.reference)), new Set([first.reference, secondReference]));
  for (const row of rows) {
    assert.equal(row.source, 'WEBSITE');
    assert.equal(row.status, 'NEW');
    assert.equal(row.program_id, program.id);
    assert.equal(row.consent_version, catalog.consent_version);
    assert.ok(row.consented_at instanceof Date);
    assert.equal(row.owner_id, null);
  }
} finally {
  await db.end();
}
console.log('B2 public smoke passed: 20 localized pages, 404s, validation, concurrency, conflict, rate limit and MySQL Lead/consent checks.');
