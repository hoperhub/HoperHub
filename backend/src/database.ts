import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { createPool, type PoolConnection } from 'mysql2/promise';
import { config } from './config';
import connection from './mysql-options.cjs';

@Injectable()
export class Database implements OnApplicationShutdown {
  readonly pool = createPool({ ...connection.mysqlOptions(config.databaseUrl), timezone: 'Z', connectionLimit: 8 });

  async ready() {
    const [rows] = await this.pool.execute(
      'SELECT filename FROM schema_migrations WHERE filename IN (?, ?, ?, ?, ?, ?, ?, ?)',
      ['001-foundation.sql', '002-identity-audit.sql', '003-public-intake.sql', '004-crm-admissions.sql', '005-people.sql', '006-academic.sql', '007-finance.sql', '008-tasks.sql'],
    );
    return Array.isArray(rows) && rows.length === 8;
  }

  async transaction<T>(work: (connection: PoolConnection) => Promise<T>, readCommitted = false): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      if (readCommitted) await connection.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
      await connection.beginTransaction();
      const result = await work(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
