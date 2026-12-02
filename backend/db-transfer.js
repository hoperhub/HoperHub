import { readFileSync, writeFileSync } from 'node:fs';
import mysql from 'mysql2/promise';
import { connectionOptions, hash, id, migrationFiles, now, schemaVersion } from './db.js';

export const tables = migrationFiles.flatMap(file => {
  const sql = readFileSync(new URL('./mysql/' + file, import.meta.url), 'utf8');
  return [...sql.matchAll(/^CREATE TABLE IF NOT EXISTS (\w+) \(/gm)].map(match => match[1]);
}).filter(table => !['app_write_lock','login_sessions','invites'].includes(table));

export const orderedTables = new Set(['activities','payments','session_changes']);
const defaults = new Set(['notification_policies','integration_settings']);
const quoted = value => '`' + value + '`';

function encode(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key, ArrayBuffer.isView(value) ? { base64: Buffer.from(value).toString('base64') } : value
  ]));
}

async function readTable(store, table) {
  const rows = await store.all('SELECT * FROM ' + quoted(table) + (orderedTables.has(table) ? ' ORDER BY ordinal' : ''));
  return rows.map(encode);
}

function comparable(table, rows) {
  const entries = rows.map(row => JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b]) => a.localeCompare(b)))));
  return JSON.stringify(orderedTables.has(table) ? entries : entries.sort());
}

export async function exportSnapshot(store, file) {
  const records = await store.transaction(async () => {
    const data = {};
    for (const table of tables) data[table] = await readTable(store, table);
    return data;
  }, { readOnly: true });
  const payload = { format: 'hoperhub-mysql-v1', version: schemaVersion, taken_at: now(), records };
  writeFileSync(file, JSON.stringify({ digest: hash(JSON.stringify(payload)), payload }) + '\n', { flag: 'wx', mode: 0o600 });
  return Object.fromEntries(tables.map(table => [table, records[table].length]));
}

export function readSnapshot(file) {
  const { digest, payload } = JSON.parse(readFileSync(file, 'utf8'));
  if (payload?.format !== 'hoperhub-mysql-v1' || payload.version !== schemaVersion ||
      hash(JSON.stringify(payload)) !== digest || Object.keys(payload.records || {}).length !== tables.length ||
      !tables.every(table => Array.isArray(payload.records[table]))) {
    throw new Error('Invalid or unsupported Hoper Hub snapshot.');
  }
  return payload.records;
}

export async function loadRecords(store, records) {
  return store.transaction(async () => {
    for (const table of tables) {
      if (!defaults.has(table) && await store.get('SELECT 1 FROM ' + quoted(table) + ' LIMIT 1')) {
        throw new Error('Restore or import requires a new, empty MySQL schema.');
      }
    }
    const counts = {};
    for (const table of tables) {
      if (!Object.hasOwn(records, table)) continue;
      const input = records[table];
      if (defaults.has(table)) await store.run('DELETE FROM ' + quoted(table));
      const fields = (await store.all(`SELECT COLUMN_NAME AS name FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND EXTRA NOT LIKE '%INVISIBLE%' ORDER BY ORDINAL_POSITION`, table))
        .map(field => field.name);
      const sql = 'INSERT INTO ' + quoted(table) + ' (' + fields.map(quoted).join(',') + ') VALUES (' + fields.map(() => '?').join(',') + ')';
      // The original lesson must exist before its make-up lesson.
      const rows = table === 'class_sessions' ? [...input].sort((a,b) => Number(Boolean(a.makeup_for)) - Number(Boolean(b.makeup_for))) : input;
      for (const row of rows) {
        if (!row || Object.keys(row).length !== fields.length || !fields.every(field => Object.hasOwn(row,field))) {
          throw new Error('Unexpected columns in ' + table);
        }
        await store.run(sql, ...fields.map(field => {
          const value = row[field];
          if (field === 'contents' && typeof value?.base64 === 'string') return Buffer.from(value.base64, 'base64');
          return value;
        }));
      }
      const actual = await readTable(store, table);
      if (comparable(table, actual) !== comparable(table, input)) throw new Error('Reconciliation failed for ' + table);
      counts[table] = actual.length;
    }
    return counts;
  });
}

export async function scratchDatabase(base, label) {
  if (!['test','pilot'].includes(label)) throw new Error('Invalid scratch database label.');
  const url = new URL(base);
  const name = 'hoperhub_' + label + '_' + id().replaceAll('-', '');
  const connection = await mysql.createConnection(connectionOptions(base, false));
  try { await connection.query('CREATE DATABASE ' + quoted(name) + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin'); }
  finally { await connection.end(); }
  url.pathname = '/' + name;
  return {
    url: url.href, name,
    async drop() {
      const cleanup = await mysql.createConnection(connectionOptions(base, false));
      try { await cleanup.query('DROP DATABASE IF EXISTS ' + quoted(name)); }
      finally { await cleanup.end(); }
    }
  };
}
