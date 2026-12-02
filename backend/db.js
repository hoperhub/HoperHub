import { AsyncLocalStorage } from 'node:async_hooks';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import mysql from 'mysql2/promise';

export const id = randomUUID;
export const token = () => randomBytes(32).toString('base64url');
export const hash = value => createHash('sha256').update(value).digest('hex');
export const now = () => new Date().toISOString();
export const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
export const roles = ['admin', 'ceo', 'academic', 'admissions', 'teacher', 'finance'];
export const programs = ['Nền tảng tiếng Anh', 'Giao tiếp tiếng Anh'];
export const demoPassword = process.env.HOPER_DEMO_PASSWORD || randomBytes(24).toString('hex');

export const migrationFiles = ['001-mvp.sql', '002-growth.sql', '003-scale.sql'];
export const schemaVersion = migrationFiles.length;

export function loadLocalEnv() {
  const file = new URL('../.runtime/mysql.env', import.meta.url);
  if (existsSync(file)) process.loadEnvFile(file);
}

export function databaseUrl(name) {
  const value = process.env[name];
  if (!value) throw new Error('Set ' + name + ' to a MySQL connection URL. See README.md.');
  return value;
}

export function connectionOptions(value, useSchema = true) {
  let url;
  try { url = new URL(value); }
  catch { throw new Error('Invalid MySQL connection URL.'); }
  const database = decodeURIComponent(url.pathname.slice(1));
  if (url.protocol !== 'mysql:' || !url.hostname || !url.username || !/^[a-zA-Z0-9_]{1,64}$/.test(database)) {
    throw new Error('Use mysql://user:password@host:port/schema with a valid schema name.');
  }
  const useTls = url.searchParams.get('tls') === 'true';
  const caFile = process.env.HOPER_MYSQL_CA_FILE;
  const rsaFile = process.env.HOPER_MYSQL_RSA_KEY_FILE;
  return {
    host: url.hostname.replace(/^\[|\]$/g, ''), port: Number(url.port || 3306),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    database: useSchema ? database : undefined,
    charset: 'utf8mb4', timezone: 'Z', decimalNumbers: true, dateStrings: true,
    serverPublicKey: !useTls && rsaFile ? readFileSync(rsaFile) : undefined,
    ssl: useTls ? { rejectUnauthorized: true, verifyIdentity: true, ...(caFile ? { ca:readFileSync(caFile) } : {}) } : undefined
  };
}

export function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}

export function verifyPassword(password, stored) {
  const [salt, digest] = stored.split(':');
  return timingSafeEqual(Buffer.from(digest, 'hex'), scryptSync(password, salt, 64));
}

async function migrate(connection, database) {
  const lock = 'hoperhub:migrate:' + hash(database).slice(0, 36);
  const [[named]] = await connection.execute('SELECT GET_LOCK(?,30) AS acquired', [lock]);
  if (named.acquired !== 1) throw new Error('Could not acquire MySQL migration lock.');
  try {
    await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version INT PRIMARY KEY, digest CHAR(64) NOT NULL
    ) ENGINE=InnoDB`);
    const [completed] = await connection.query('SELECT version,digest FROM schema_migrations ORDER BY version');
    if (completed.length > schemaVersion || completed.some((entry, index) => entry.version !== index + 1)) {
      throw new Error('Unsupported MySQL schema migration history.');
    }
    for (const [index, file] of migrationFiles.entries()) {
      const sql = readFileSync(new URL('./mysql/' + file, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
      const digest = hash(sql);
      const version = index + 1;
      if (completed[index]) {
        if (completed[index].digest !== digest) throw new Error('MySQL migration has changed: ' + file);
        continue;
      }
      // MySQL commits DDL implicitly. Each migration statement can be retried after interruption.
      for (const statement of sql.split('\n-- statement\n')) {
        if (statement.trim()) await connection.query(statement);
      }
      await connection.execute('INSERT INTO schema_migrations VALUES (?,?)', [version, digest]);
    }
  } finally {
    await connection.execute('SELECT RELEASE_LOCK(?)', [lock]);
  }
}

export async function openDatabase(url) {
  const options = connectionOptions(url);
  const pool = mysql.createPool({ ...options, connectionLimit: 8, multipleStatements: false });
  try {
    const connection = await pool.getConnection();
    try { await migrate(connection, options.database); }
    finally { connection.release(); }
  } catch (error) {
    await pool.end();
    throw error;
  }

  const context = new AsyncLocalStorage();
  const execute = async (sql, args) => (await (context.getStore() ?? pool).execute(sql, args))[0];
  const all = (sql, ...args) => execute(sql, args);
  const get = async (sql, ...args) => (await all(sql, ...args))[0];
  async function run(sql, ...args) {
    const result = await execute(sql, args);
    return { changes: result.affectedRows };
  }

  async function transaction(callback, { readOnly = false } = {}) {
    if (context.getStore()) throw new Error('Nested database transaction.');
    const connection = await pool.getConnection();
    try {
      if (readOnly) await connection.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
      else {
        await connection.beginTransaction();
        // Serialize mutation workflows that check multiple rows before writing.
        await connection.query('SELECT id FROM app_write_lock WHERE id=1 FOR UPDATE');
      }
      const result = await context.run(connection, callback);
      await connection.commit();
      return result;
    } catch (error) {
      try { await connection.rollback(); } catch { connection.destroy(); }
      throw error;
    } finally {
      connection.release();
    }
  }

  return { run, get, all, transaction, close: () => pool.end() };
}

export async function filterRows(rows, predicate) {
  const matching = [];
  for (const row of rows) if (await predicate(row)) matching.push(row);
  return matching;
}

export async function someRow(rows, predicate) {
  for (const row of rows) if (await predicate(row)) return true;
  return false;
}

export async function mapRows(rows, transform) {
  const result = [];
  for (const row of rows) result.push(await transform(row));
  return result;
}

export async function bootstrap(store, { demo, adminEmail, adminPassword } = {}) {
  return store.transaction(async () => {
    if (await store.get('SELECT id FROM users LIMIT 1')) {
      const isDemo = Boolean(await store.get("SELECT id FROM users WHERE id='admin'"));
      if (isDemo !== Boolean(demo)) throw new Error('Use separate databases for demo and staging.');
      return;
    }
    if (demo) {
      const names = { admin: 'Quản trị hệ thống', ceo: 'Rio', academic: 'Sandy', teacher: 'Ngọc Mai', admissions: 'Tuyển sinh', finance: 'Học phí' };
      const password = passwordHash(demoPassword);
      for (const role of roles) {
        await store.run("INSERT INTO users VALUES (?, ?, ?, ?, ?, 'active')", role, role + '@hoper.test', names[role], role, password);
      }
      await store.run('INSERT INTO teachers VALUES (?, ?, ?)', 'teacher-demo', 'teacher', names.teacher);
      await store.run('INSERT INTO classes VALUES (?, ?, ?, ?)', 'class-demo', 'Lớp thử nghiệm', programs[0], 8);
      await store.run('INSERT INTO assignments VALUES (?, ?, ?, ?, NULL)', 'assignment-demo', 'class-demo', 'teacher-demo', today());
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail || '') || !adminPassword || adminPassword.length < 12 || adminPassword.length > 128) {
      throw new Error('Set HOPER_ADMIN_EMAIL and HOPER_ADMIN_PASSWORD (12–128 characters) before initializing a database.');
    }
    await store.run("INSERT INTO users VALUES (?, ?, ?, 'admin', ?, 'active')", id(), adminEmail.toLowerCase(), 'Admin', passwordHash(adminPassword));
  });
}
