import { Injectable, HttpException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import type { RowDataPacket } from 'mysql2';
import { Database } from './database';
import security from './security.cjs';

export interface Actor {
  id: string;
  email: string;
  name: string;
  role: string;
  state: 'active' | 'locked';
}

interface UserRow extends RowDataPacket, Actor {
  password_hash: string;
}

interface SessionRow extends RowDataPacket, Actor {
  csrf_nonce: Buffer;
}

@Injectable()
export class AuthService {
  private attempts = new Map<string, number>();
  private windowEndsAt = 0;
  private totalAttempts = 0;
  private activeVerifications = 0;
  private readonly dummyHash = 'scrypt-v1$' + '0'.repeat(32) + '$' + '0'.repeat(128);

  constructor(private readonly db: Database) {}

  private limit(ip: string, email: string) {
    const now = Date.now();
    if (now >= this.windowEndsAt) {
      this.attempts.clear();
      this.totalAttempts = 0;
      this.windowEndsAt = now + 10 * 60 * 1000;
    }
    const accountKey = 'account:' + security.tokenHash(email).toString('hex');
    const ipKey = 'ip:' + ip;
    const accountCount = this.attempts.get(accountKey) ?? 0;
    const ipCount = this.attempts.get(ipKey) ?? 0;
    if (accountCount >= 5 || ipCount >= 10 || this.totalAttempts >= 1000) {
      throw new HttpException({ code: 'RATE_LIMITED', message: 'Vui lòng thử lại sau.' }, 429);
    }
    this.attempts.set(accountKey, accountCount + 1);
    this.attempts.set(ipKey, ipCount + 1);
    this.totalAttempts++;
  }

  async login(email: string, password: string, ip: string) {
    const normalizedEmail = email.trim().toLowerCase();
    this.limit(ip, normalizedEmail);
    if (this.activeVerifications >= 4) throw new ServiceUnavailableException('Vui lòng thử lại sau.');
    this.activeVerifications++;
    try {
      const [rows] = await this.db.pool.execute<UserRow[]>(
        `SELECT id, email, display_name AS name, role_id AS role, status AS state, password_hash
         FROM users WHERE email = ?`,
        [normalizedEmail],
      );
      const user = rows[0];
      const valid = await security.verifyPassword(password, user?.password_hash ?? this.dummyHash);
      if (!user || !valid || user.state !== 'active') {
        throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Email hoặc mật khẩu chưa đúng.' });
      }
      const session = security.newSession();
      const actor = await this.db.transaction(async (connection) => {
        const [[current]] = await connection.execute<UserRow[]>(
          `SELECT id, email, display_name AS name, role_id AS role, status AS state, password_hash
           FROM users WHERE id = ? FOR UPDATE`, [user.id],
        );
        if (!current || current.state !== 'active' || current.password_hash !== user.password_hash) {
          throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Email hoặc mật khẩu chưa đúng.' });
        }
        await connection.execute(
          `INSERT INTO login_sessions (token_hash, user_id, csrf_nonce, expires_at)
           VALUES (?, ?, ?, UTC_TIMESTAMP(3) + INTERVAL 8 HOUR)`,
          [session.hash, current.id, session.nonce],
        );
        return { id: current.id, email: current.email, name: current.name, role: current.role, state: current.state };
      });
      return { actor, token: session.token };
    } finally {
      this.activeVerifications--;
    }
  }

  async session(cookie: string | undefined) {
    const token = security.readSessionCookie(cookie);
    if (!token) throw new UnauthorizedException();
    const hash = security.tokenHash(token);
    const [rows] = await this.db.pool.execute<SessionRow[]>(
      `SELECT u.id, u.email, u.display_name AS name, u.role_id AS role, u.status AS state, s.csrf_nonce
       FROM login_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP(3) AND u.status = 'active'`,
      [hash],
    );
    const record = rows[0];
    if (!record) throw new UnauthorizedException();
    const actor: Actor = { id: record.id, email: record.email, name: record.name, role: record.role, state: record.state };
    return { actor, hash, nonce: record.csrf_nonce };
  }

  async logout(hash: Buffer) {
    await this.db.pool.execute('UPDATE login_sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE token_hash = ?', [hash]);
  }
}
