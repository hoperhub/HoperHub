import { databaseUrl, loadLocalEnv, openDatabase } from './db.js';
import { exportSnapshot, loadRecords, readSnapshot } from './db-transfer.js';

const [mode, file] = process.argv.slice(2);
if (process.argv.length !== 4 || !['export','restore'].includes(mode) || !file) {
  throw new Error('Usage: npm run snapshot -- export|restore <snapshot.json>');
}

loadLocalEnv();
const records = mode === 'restore' ? readSnapshot(file) : null;
const store = await openDatabase(databaseUrl('HOPER_MYSQL_URL'));
try {
  const counts = mode === 'export' ? await exportSnapshot(store, file) : await loadRecords(store, records);
  console.log(mode === 'export' ? 'Snapshot written' : 'Snapshot restored', file,
    '·', Object.values(counts).reduce((total, count) => total + count, 0), 'rows');
} finally {
  await store.close();
}
