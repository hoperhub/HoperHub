import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from './local-db.mjs';

const folder = new URL('../mysql/', import.meta.url);
const connection = await mysql.createConnection({ ...options.mysqlOptions(localDatabaseUrl()), multipleStatements: true });

try {
  const [[lock]] = await connection.query("SELECT GET_LOCK(CONCAT(DATABASE(), ':migration'), 10) AS acquired");
  if (lock.acquired !== 1) throw new Error('Could not acquire the migration lock.');
  await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename VARCHAR(120) PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`);

  const filenames = (await readdir(folder)).filter(name => /^\d{3}-[a-z-]+\.sql$/.test(name)).sort();
  for (const name of filenames) {
    const sql = await readFile(new URL(name, folder), 'utf8');
    const checksum = createHash('sha256').update(sql.replaceAll('\r\n', '\n')).digest('hex');
    const [[existing]] = await connection.execute('SELECT checksum FROM schema_migrations WHERE filename = ?', [name]);
    if (existing) {
      if (existing.checksum !== checksum) throw new Error('Migration checksum changed: ' + name);
      continue;
    }
    await connection.query(sql);
    await connection.execute('INSERT INTO schema_migrations (filename, checksum) VALUES (?, ?)', [name, checksum]);
    console.log('Applied ' + name);
  }
  console.log('Schema is current.');
} finally {
  await connection.end();
}
