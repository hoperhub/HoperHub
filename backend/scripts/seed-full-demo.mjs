import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import security from '../src/security.cjs';
import { localDatabaseUrl } from './local-db.mjs';
import { id, loadFixtures, prefix } from './demo-fixtures.mjs';
import { verifyFixtures } from './verify-demo-fixtures.mjs';

async function run() {
  const url = localDatabaseUrl();
  const schema = new URL(url).pathname.slice(1);
  assert.equal(process.env.HOPER_FULL_DEMO_SCHEMA, schema,
    'Set HOPER_FULL_DEMO_SCHEMA to the verified, isolated local schema name');
  const password = process.env.HOPER_DEV_PASSWORD;
  assert.ok(password && password.length >= 12 && password.length <= 128, 'Set a local HOPER_DEV_PASSWORD (12–128 characters)');
  const db = await mysql.createConnection({ ...options.mysqlOptions(url), timezone: 'Z', dateStrings: true });
  const rows = async (sql, args = []) => (await db.execute(sql, args))[0];
  const one = async (sql, args) => (await rows(sql, args))[0];
  const created = {};
  const related = async (table, data) => {
    const columns = Object.keys(data);
    await db.execute('INSERT INTO ' + mysql.escapeId(table) + ' (' + columns.map(key => mysql.escapeId(key)).join(',') +
      ') VALUES (' + columns.map(() => '?').join(',') + ')', Object.values(data));
    created[table] = (created[table] ?? 0) + 1;
    return true;
  };
  const insert = async (table, data, keys = ['id']) => {
    const predicate = keys.map(key => mysql.escapeId(key) + '=?').join(' AND ');
    if (await one('SELECT 1 FROM ' + mysql.escapeId(table) + ' WHERE ' + predicate, keys.map(key => data[key]))) return false;
    return related(table, data);
  };

  try {
    const target = await one('SELECT DATABASE() AS db, @@foreign_key_checks AS fk');
    assert.ok(target.db === schema && target.fk === 1, 'Unexpected database or inactive foreign key checks');
    const tables = await rows("SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME");
    const counts = async () => Object.fromEntries(await Promise.all(tables.map(async ({ name }) =>
      [name, (await one('SELECT COUNT(*) AS count FROM ' + mysql.escapeId(name))).count])));
    assert.ok((await one("SELECT GET_LOCK(CONCAT(DATABASE(), ':migration'), 10) AS acquired")).acquired === 1,
      'Database migration lock could not be acquired');
    await db.beginTransaction();
    try {
      assert.ok(await one('SELECT id FROM academic_lock WHERE id=1 FOR UPDATE'), 'Academic migration required');
      assert.ok(await one('SELECT id FROM finance_lock WHERE id=1 FOR UPDATE'), 'Finance migration required');
      const before = await counts();
      assert.equal(before.schema_migrations, 7, 'Expected the current 001–007 migration set');
      assert.equal(before.roles, 6, 'Expected the application role catalog');
      // Dedicated demo schemas must have fictional contact data. The operator also reviews
      // business tables without a contact field before acknowledging the schema.
      const foreignContacts = await one(`SELECT
        (SELECT COUNT(*) FROM users WHERE email NOT LIKE '%@example.test') +
        (SELECT COUNT(*) FROM guardians WHERE email IS NULL OR email NOT LIKE '%@example.test') +
        (SELECT COUNT(*) FROM leads WHERE channel NOT LIKE '%@example.test') AS count`);
      assert.equal(foreignContacts.count, 0, 'Existing contact data could not be classified as fictional');
      const accounts = await rows("SELECT id,role_id FROM users WHERE status='active' AND ((email='ceo@example.test' AND role_id='ceo') OR (email='admissions@example.test' AND role_id='admissions')) FOR SHARE");
      const byRole = Object.fromEntries(accounts.map(account => [account.role_id, account.id]));
      assert.ok(byRole.ceo && byRole.admissions, 'Run the base demo account seed first');
      const { day } = await one(`SELECT COALESCE(
        (SELECT DATE_FORMAT(published_at, '%Y-%m-%d') FROM programs WHERE id=? AND code='full-demo-1'),
        DATE_FORMAT(UTC_TIMESTAMP() + INTERVAL 7 HOUR, '%Y-%m-%d')) AS day`, [id(1, 0)]);
      await loadFixtures({ insert, related }, { day, ceo: byRole.ceo, admissions: byRole.admissions,
        passwordHash: await security.hashPassword(password) });
      const verification = await verifyFixtures(rows, prefix + '%', day);
      const after = await counts();
      for (const { name } of tables) {
        assert.equal(after[name] - before[name], created[name] ?? 0, 'Unexpected row-count change in ' + name);
      }
      await db.commit();
      console.log(JSON.stringify({ schema, anchor: day, before, created, after, verification }, null, 2));
    } catch (error) {
      await db.rollback();
      throw error;
    }
  } finally {
    await db.end();
  }
}

try {
  await run();
} catch (error) {
  const reason = error instanceof assert.AssertionError ? error.message : error.code ?? 'Check the local database configuration';
  console.error('Full demo seed failed:', reason);
  process.exitCode = 1;
}
