import test from 'node:test';
import assert from 'node:assert/strict';
import { serialize } from 'node:v8';
import { id, loadFixtures } from '../scripts/demo-fixtures.mjs';

test('full demo fixture keys are stable and a repeat preserves edited rows', async () => {
  const tables = new Map();
  const table = name => {
    if (!tables.has(name)) tables.set(name, new Map());
    return tables.get(name);
  };
  const seed = {
    async insert(name, data, keys = ['id']) {
      const key = keys.map(column => data[column]).join(':');
      if (table(name).has(key)) return false;
      table(name).set(key, data);
      return true;
    },
    async related(name, data) {
      table(name).set(table(name).size, data);
    },
  };
  const config = { day: '2026-12-03', ceo: 'demo-manager', admissions: 'demo-admissions', passwordHash: 'test-hash' };
  await loadFixtures(seed, config);
  assert.equal(table('classes').size, 10);
  assert.equal(table('students').size, 30);
  assert.equal(table('enrollments').size, 31);
  assert.equal(table('invoices').size, 12);
  const student = table('students').get(id(8, 0));
  student.name = 'Edits kept across reruns';
  const before = serialize(tables);
  await loadFixtures(seed, { ...config, passwordHash: 'other-test-hash' });
  assert.ok(serialize(tables).equals(before), 'Replay changed stored rows');
});
