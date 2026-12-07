import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import security from '../src/security.cjs';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from './local-db.mjs';

const url = localDatabaseUrl();
const password = process.env.HOPER_DEV_PASSWORD;
if (!password) throw new Error('Set a local HOPER_DEV_PASSWORD with 12–128 characters.');
const hash = await security.hashPassword(password);
const connection = await mysql.createConnection(options.mysqlOptions(url));
try {
  for (const [role, name] of [
    ['admin', 'Quản trị mẫu'],
    ['ceo', 'Quản lý mẫu'],
    ['teacher', 'Giáo viên mẫu'],
    ['admissions', 'Tuyển sinh mẫu'],
  ]) {
    await connection.execute(
      `INSERT INTO users (id, email, display_name, password_hash, role_id)
       VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = id`,
      [randomUUID(), role + '@example.test', name, hash, role],
    );
  }
  await connection.execute(
    "INSERT INTO teachers (id, user_id, display_name) SELECT id, id, display_name FROM users WHERE email = 'teacher@example.test' AND role_id = 'teacher' ON DUPLICATE KEY UPDATE teachers.id = teachers.id",
  );
  console.log('Local sample accounts: admin@example.test, ceo@example.test, teacher@example.test, admissions@example.test');
  if (process.env.HOPER_TRIAL_DEMO === '1') {
    await connection.execute(
      `INSERT INTO programs (id, code, slug, name_vi, name_en, published_at)
       VALUES (?, 'demo-trial', 'demo-trial', 'Chương trình học thử mẫu', 'Sample trial program', UTC_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE id = id`,
      ['6854941d-e7c4-40ad-a5c2-5b663a2276ae'],
    );
    await connection.execute(
      "INSERT INTO levels (id, program_id, code, label) SELECT ?, id, 'demo-level', 'Trình độ mẫu' FROM programs WHERE code = 'demo-trial' ON DUPLICATE KEY UPDATE levels.id = levels.id",
      ['7555aea6-614d-4f01-ae94-cd23943f48ff'],
    );
    console.log('Seeded fictional public trial catalog.');
  }
} finally {
  await connection.end();
}
