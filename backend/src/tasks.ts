import { randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException,
  Param, ParseUUIDPipe, Patch, Post, Query, Req, SetMetadata, UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { checkMutation, lockSession, PermissionGuard, SessionGuard, type AuthenticatedRequest } from './controllers';
import type { Actor } from './auth.service';
import { Database } from './database';
import { PeopleService } from './people';
import security from './security.cjs';

const statuses = ['todo', 'in_progress', 'done'] as const;
type Status = typeof statuses[number];
const grant = () => SetMetadata('permission', 'task.access');
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const manager = (actor: Actor) => security.hasPermission(actor.role, 'task.manage');
type Assignee = { id: string; name: string; role: string } & RowDataPacket;

class TaskFields {
  @IsUUID() assignee_id!: string;
  @IsOptional() @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/) @IsDateString({ strict: true }) due_on?: string | null;
}
class CreateTask extends TaskFields {
  @IsString() @MaxLength(160) @Matches(/\S/) title!: string;
  @IsOptional() @IsUUID() student_id?: string;
}
class UpdateTask extends TaskFields {
  @IsIn(statuses) status!: Status;
  @IsInt() @Min(1) version!: number;
}
class TaskQuery {
  @IsIn(['mine', 'created', 'all']) scope = 'mine';
  @IsOptional() @IsUUID() assignee_id?: string;
  @IsOptional() @IsIn(statuses) status?: Status;
  @IsOptional() @IsIn(['today', 'overdue', 'upcoming', 'none']) due?: 'today' | 'overdue' | 'upcoming' | 'none';
  @Type(() => Number) @IsInt() @Min(1) @Max(100000) page = 1;
}

type Values = { assignee_id: string; status: Status; due_on: string | null };
interface TaskRow extends RowDataPacket, Values {
  id: string;
  student_id: string | null;
  created_by: string;
  version: number;
}

const fields = "t.id, t.title, t.created_by, t.assignee_id, u.display_name AS assignee_name, t.status, t.version, DATE_FORMAT(t.due_on, '%Y-%m-%d') AS due_on";
const from = ' FROM tasks t JOIN users u ON u.id = t.assignee_id';

@UseGuards(SessionGuard, PermissionGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly db: Database, private readonly people: PeopleService) {}

  private async canReadStudent(connection: PoolConnection, actor: Pick<Actor, 'id' | 'role'>, id: string, lock = false) {
    return security.hasPermission(actor.role, 'student.read') && await this.people.canReadStudent(connection, actor, id, lock);
  }

  private async eligible(connection: PoolConnection, student?: string | null, assignee?: string) {
    const [users] = await connection.execute<Assignee[]>(
      "SELECT id, display_name AS name, role_id AS role FROM users WHERE status = 'active'" +
      (assignee ? ' AND id = ? FOR SHARE' : ' ORDER BY display_name, id'), assignee ? [assignee] : [],
    );
    const options = [];
    for (const user of users) {
      if (security.hasPermission(user.role, 'task.access') &&
        (!student || await this.canReadStudent(connection, user, student, Boolean(assignee)))) {
        options.push({ id: user.id, name: user.name });
      }
    }
    return options;
  }

  @Get('assignees') @grant()
  assignees(@Req() req: AuthenticatedRequest, @Query('student_id', new ParseUUIDPipe({ optional: true })) student?: string) {
    return this.db.transaction(async connection => {
      if (student && !await this.canReadStudent(connection, req.session.actor, student)) throw new NotFoundException();
      return this.eligible(connection, student);
    });
  }

  @Get('summary') @grant()
  async summary(@Req() req: AuthenticatedRequest) {
    const date = today();
    const [[row]] = await this.db.pool.execute<RowDataPacket[]>(
      "SELECT COUNT(CASE WHEN due_on = ? THEN 1 END) AS today, COUNT(CASE WHEN due_on < ? THEN 1 END) AS overdue FROM tasks WHERE assignee_id = ? AND status <> 'done'",
      [date, date, req.session.actor.id],
    );
    return row;
  }

  @Get() @grant()
  list(@Req() req: AuthenticatedRequest, @Query() query: TaskQuery) {
    const actor = req.session.actor;
    if (query.scope === 'all' && !manager(actor)) throw new ForbiddenException();
    const where = ['1=1'];
    const params: string[] = [];
    if (query.scope !== 'all') {
      where.push(query.scope === 'mine' ? 't.assignee_id = ?' : 't.created_by = ?');
      params.push(actor.id);
    }
    if (query.assignee_id) { where.push('t.assignee_id = ?'); params.push(query.assignee_id); }
    if (query.status) { where.push('t.status = ?'); params.push(query.status); }
    const date = today();
    const operators = { today: '=', overdue: '<', upcoming: '>' };
    if (query.due === 'none') where.push('t.due_on IS NULL');
    else if (query.due) {
      where.push("t.status <> 'done'", 't.due_on ' + operators[query.due] + ' ?');
      params.push(date);
    }
    const conditions = ' WHERE ' + where.join(' AND ');
    const limit = 25;
    return this.db.transaction(async connection => {
      const [[count]] = await connection.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM tasks t' + conditions, params);
      const [items] = await connection.execute<TaskRow[]>(
        'SELECT ' + fields + from + conditions +
        " ORDER BY t.status = 'done', t.due_on IS NULL, t.due_on, t.created_at DESC, t.id LIMIT ? OFFSET ?",
        [...params, limit, (query.page - 1) * limit],
      );
      return { items, total: Number(count.total), page: query.page, limit, today: date };
    });
  }

  @Post() @grant()
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTask) {
    checkMutation(req);
    return this.db.transaction(async connection => {
      const actor = await lockSession(connection, req);
      await this.assertAssignment(connection, actor, dto.assignee_id, dto.student_id);
      const id = randomUUID();
      const initial = { assignee_id: dto.assignee_id, status: 'todo' as const, due_on: dto.due_on ?? null };
      await connection.execute(
        'INSERT INTO tasks (id, title, student_id, created_by, assignee_id, due_on) VALUES (?, ?, ?, ?, ?, ?)',
        [id, dto.title.trim(), dto.student_id ?? null, actor.id, initial.assignee_id, initial.due_on],
      );
      await this.history(connection, id, actor.id, null, initial);
      return { id };
    });
  }

  private async assertAssignment(connection: PoolConnection, actor: Actor, assignee: string, student?: string | null) {
    if (student && !await this.canReadStudent(connection, actor, student, true)) throw new NotFoundException();
    if (!(await this.eligible(connection, student, assignee)).length) {
      throw new BadRequestException({ code: 'TASK_ASSIGNEE_UNAVAILABLE' });
    }
  }

  private async record(connection: PoolConnection, actor: Actor, id: string, lock = false) {
    const [[row]] = await connection.execute<TaskRow[]>(
      'SELECT ' + fields + ', t.student_id' + from + ' WHERE t.id = ?' + (lock ? ' FOR UPDATE OF t' : ''), [id],
    );
    if (!row || (row.assignee_id !== actor.id && row.created_by !== actor.id && !manager(actor))) throw new NotFoundException();
    return row;
  }

  @Get(':id') @grant()
  detail(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    const actor = req.session.actor;
    return this.db.transaction(async connection => {
      const row = await this.record(connection, actor, id);
      const [history] = await connection.execute<RowDataPacket[]>(
        `SELECT h.id, u.display_name AS actor_name, h.before_values, h.after_values,
          CONCAT(DATE_FORMAT(h.created_at, '%Y-%m-%dT%H:%i:%s'), 'Z') AS created_at,
          a.display_name AS assignee_name
          FROM task_history h JOIN users u ON u.id = h.actor_id
          JOIN users a ON a.id = JSON_UNQUOTE(JSON_EXTRACT(h.after_values, '$.assignee_id'))
          WHERE h.task_id = ? ORDER BY h.id DESC`, [id],
      );
      return {
        ...row, history, can_assign: row.created_by === actor.id || manager(actor),
        student_id: row.student_id && await this.canReadStudent(connection, actor, row.student_id) ? row.student_id : null,
        has_student: Boolean(row.student_id),
      };
    });
  }

  @Patch(':id') @grant()
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTask) {
    checkMutation(req);
    return this.db.transaction(async connection => {
      const actor = await lockSession(connection, req);
      const row = await this.record(connection, actor, id, true);
      if (row.version !== dto.version) throw new ConflictException({ code: 'STALE_VERSION' });
      if (dto.assignee_id !== row.assignee_id) {
        if (row.created_by !== actor.id && !manager(actor)) throw new ForbiddenException();
        await this.assertAssignment(connection, actor, dto.assignee_id, row.student_id);
      }
      const before = { assignee_id: row.assignee_id, status: row.status, due_on: row.due_on };
      const after = { assignee_id: dto.assignee_id, status: dto.status, due_on: dto.due_on ?? null };
      if (JSON.stringify(before) !== JSON.stringify(after)) {
        await connection.execute(
          'UPDATE tasks SET assignee_id = ?, status = ?, due_on = ?, version = version + 1 WHERE id = ?',
          [after.assignee_id, after.status, after.due_on, id],
        );
        await this.history(connection, id, actor.id, before, after);
      }
      return { id };
    });
  }

  private history(connection: PoolConnection, id: string, actorId: string, before: Values | null, after: Values) {
    return connection.execute('INSERT INTO task_history (task_id, actor_id, before_values, after_values) VALUES (?, ?, ?, ?)',
      [id, actorId, before ? JSON.stringify(before) : null, JSON.stringify(after)]);
  }
}
