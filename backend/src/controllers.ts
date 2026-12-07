import {
  CanActivate, Controller, ExecutionContext, ForbiddenException, Get, HttpCode, Injectable, Post,
  Body, Req, Res, SetMetadata, ServiceUnavailableException, UseGuards,
  BadRequestException, ConflictException, NotFoundException, Param, ParseUUIDPipe, Patch, Query,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiCookieAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, Length, MaxLength, ValidateIf } from 'class-validator';
import type { Request, Response } from 'express';
import type { RowDataPacket, PoolConnection } from 'mysql2/promise';
import { AuthService } from './auth.service';
import type { Actor } from './auth.service';
import { config } from './config';
import { Database } from './database';
import security from './security.cjs';

export type AuthenticatedRequest = Request & { session: Awaited<ReturnType<AuthService['session']>> };

function checkOrigin(req: Request) {
  if (req.get('origin') !== config.origin) {
    throw new ForbiddenException({ code: 'ORIGIN_REJECTED', message: 'Yêu cầu không hợp lệ.' });
  }
}

export function checkMutation(req: AuthenticatedRequest) {
  checkOrigin(req);
  if (!security.validCsrf(config.csrfSecret, req.session.nonce, req.get('x-csrf-token'))) {
    throw new ForbiddenException({ code: 'CSRF_REJECTED', message: 'Yêu cầu không hợp lệ.' });
  }
}

export async function lockSession(connection: PoolConnection, req: AuthenticatedRequest) {
  const { actor, hash } = req.session;
  const [[user]] = await connection.execute<RowDataPacket[]>(
    "SELECT id FROM users WHERE id = ? AND role_id = ? AND status = 'active' FOR SHARE",
    [actor.id, actor.role],
  );
  const [[session]] = await connection.execute<RowDataPacket[]>(
    'SELECT user_id FROM login_sessions WHERE token_hash = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(3) FOR SHARE',
    [hash, actor.id],
  );
  if (!user || !session) throw new ForbiddenException();
  return actor;
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    req.session = await this.auth.session(req.headers.cookie);
    return true;
  }
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const permission = this.reflector.get<string>('permission', context.getHandler());
    const { session } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return Boolean(permission && security.hasPermission(session.actor.role, permission));
  }
}

class LoginDto {
  @ApiProperty({ example: 'admin@example.test' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ format: 'password' })
  @IsString()
  @Length(1, 128)
  password!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    checkOrigin(req);
    const { actor, token } = await this.auth.login(dto.email, dto.password, req.socket.remoteAddress ?? 'unknown');
    res.setHeader('Set-Cookie', security.sessionCookie(token, config.secure));
    return actor;
  }

  @Get('me')
  @UseGuards(SessionGuard)
  @ApiCookieAuth()
  me(@Req() req: AuthenticatedRequest) {
    return req.session.actor;
  }

  @Get('csrf')
  @UseGuards(SessionGuard)
  @ApiCookieAuth()
  csrf(@Req() req: AuthenticatedRequest) {
    return { csrf_token: security.csrfToken(config.csrfSecret, req.session.nonce) };
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  @ApiCookieAuth()
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    checkMutation(req);
    await this.auth.logout(req.session.hash);
    res.setHeader('Set-Cookie', security.sessionCookie('', config.secure, 0));
    return { ok: true };
  }
}

class UpdateUserDto {
  @ApiPropertyOptional({ enum: security.roles })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(security.roles)
  role?: string;

  @ApiPropertyOptional({ enum: ['active', 'locked'] })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['active', 'locked'])
  state?: Actor['state'];
}

@ApiTags('Workspace')
@ApiCookieAuth()
@UseGuards(SessionGuard, PermissionGuard)
@Controller()
export class WorkspaceController {
  constructor(private readonly db: Database) {}

  @Get('workspace/hub')
  @SetMetadata('permission', 'hub.access')
  hub(@Req() req: AuthenticatedRequest) {
    return req.session.actor;
  }

  @Get('workspace/teacher')
  @SetMetadata('permission', 'teacher.access')
  teacher(@Req() req: AuthenticatedRequest) {
    return req.session.actor;
  }

  @Get('users')
  @SetMetadata('permission', 'identity.admin')
  async users(@Query('page') page = '1') {
    if (!/^[1-9]\d{0,7}$/.test(page)) throw new BadRequestException();
    const offset = (Number(page) - 1) * 50;
    const [rows] = await this.db.pool.execute<(RowDataPacket & Actor)[]>(
      'SELECT id, email, display_name AS name, role_id AS role, status AS state FROM users ORDER BY created_at DESC, id LIMIT 51 OFFSET ?',
      [offset],
    );
    return { items: rows.slice(0, 50), hasMore: rows.length > 50 };
  }

  @Patch('users/:id')
  @SetMetadata('permission', 'identity.admin')
  async updateUser(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateUserDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    checkMutation(req);
    if (dto.role === undefined && dto.state === undefined) throw new BadRequestException('Chưa có thay đổi.');
    return this.db.transaction(async (connection) => {
      // Serialize role and state changes so concurrent requests cannot remove the last active admin.
      await connection.execute("SELECT id FROM roles WHERE id = 'admin' FOR UPDATE");
      const [[actor]] = await connection.execute<RowDataPacket[]>(
        `SELECT u.id FROM users u JOIN login_sessions s ON s.user_id = u.id
         WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP(3)
           AND u.status = 'active' AND u.role_id = 'admin' FOR UPDATE`, [req.session.hash],
      );
      if (!actor) throw new ForbiddenException();
      const [[target]] = await connection.execute<(Actor & RowDataPacket)[]>(
        `SELECT id, email, display_name AS name, role_id AS role, status AS state
         FROM users WHERE id = ? FOR UPDATE`, [id],
      );
      if (!target) throw new NotFoundException();
      const role = dto.role ?? target.role;
      const state = dto.state ?? target.state;
      if (target.role === role && target.state === state) return target;
      if (target.role === 'admin' && target.state === 'active' && (role !== 'admin' || state !== 'active')) {
        const [[otherAdmin]] = await connection.execute<RowDataPacket[]>(
          "SELECT id FROM users WHERE role_id = 'admin' AND status = 'active' AND id <> ? LIMIT 1", [id],
        );
        if (!otherAdmin) {
          throw new ConflictException({ code: 'LAST_ADMIN', message: 'Cần giữ ít nhất một quản trị viên hoạt động.' });
        }
      }
      await connection.execute('UPDATE users SET role_id = ?, status = ? WHERE id = ?', [role, state, id]);
      await connection.execute(
        'UPDATE login_sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND revoked_at IS NULL', [id],
      );
      await connection.execute(
        `INSERT INTO identity_audit
         (actor_id, target_id, action, request_id, before_role, after_role, before_state, after_state)
         VALUES (?, ?, 'user.update', ?, ?, ?, ?, ?)`,
        [actor.id, id, res.getHeader('x-request-id'), target.role, role, target.state, state],
      );
      return { ...target, role, state };
    });
  }

  @Get('audit')
  @SetMetadata('permission', 'audit.read')
  async audit() {
    const [items] = await this.db.pool.execute(
      `SELECT CAST(id AS CHAR) AS id, actor_id, target_id, action, request_id,
              before_role, after_role, before_state, after_state, created_at
       FROM identity_audit ORDER BY id DESC LIMIT 50`,
    );
    return { items };
  }
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly db: Database) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready() {
    try {
      if (await this.db.ready()) return { status: 'ok' };
    } catch {
      // The readiness response stays generic regardless of database failure.
    }
    throw new ServiceUnavailableException('Service is not ready.');
  }
}
