import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { databaseUrl, loadLocalEnv, openDatabase } from './db.js';
import { loadRecords, orderedTables, tables } from './db-transfer.js';

export function readLegacy(path) {
  const source = new DatabaseSync(path, { readOnly: true });
  try {
    source.exec('BEGIN');
    const version = source.prepare('PRAGMA user_version').get().user_version;
    if (![1,2,3].includes(version)) throw new Error('Unsupported legacy SQLite schema version.');
    if (source.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' || source.prepare('PRAGMA foreign_key_check').get()) {
      throw new Error('SQLite integrity or foreign key validation failed.');
    }
    const exists = source.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?");
    const records = {};
    for (const table of tables) {
      if (!exists.get(table)) continue;
      const order = orderedTables.has(table) ? ' ORDER BY rowid' : '';
      records[table] = source.prepare('SELECT * FROM ' + table + order).all().map(row => {
        if (table === 'requests') {
          const { key, ...fields } = row;
          return { ...fields, request_key: key };
        }
        if (table === 'scale_documents') return { ...row, contents: { base64: Buffer.from(row.contents).toString('base64') } };
        return row;
      });
    }
    return records;
  } finally {
    source.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const demo = args[0] === '--demo';
  if (demo) args.shift();
  if (args.length !== 1) throw new Error('Usage: npm run db:import-sqlite -- [--demo] <old.sqlite>');
  loadLocalEnv();
  const records = readLegacy(args[0]);
  if (!records.users?.length || records.users.some(row => row.id === 'admin') !== demo) {
    throw new Error('Use --demo for demo databases. Provide a populated SQLite database that matches the target mode.');
  }
  const store = await openDatabase(databaseUrl(demo ? 'HOPER_MYSQL_DEMO_URL' : 'HOPER_MYSQL_URL'));
  try {
    const counts = await loadRecords(store, records);
    console.log('Verified SQLite import:', JSON.stringify(counts));
  } finally {
    await store.close();
  }
}
