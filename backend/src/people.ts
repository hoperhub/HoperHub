import { createHmac, randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, Get, Injectable, NotFoundException,
  Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, SetMetadata, UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { Actor } from './auth.service';
import { checkMutation, lockSession, PermissionGuard, SessionGuard, type AuthenticatedRequest } from './controllers';
import { Database } from './database';
import { config } from './config';
import { normalizeChannel } from './public-intake';
import type { RequestConversion } from './admissions-dto';
import {
  AvailabilityInput, AvailabilityQuery, DirectoryQuery, EndLink, GuardianInput, GuardianPatch,
  LinkInput, LinkPatch, StudentInput, StudentPatch, TeacherInput, TeacherPatch, type State,
} from './people-dto';

type Kind = 'students' | 'guardians' | 'teachers';
type Value = string | number | boolean | null;
type Fields = Record<string, Value>;
type Selectable = PoolConnection | Database['pool'];
interface Profile extends RowDataPacket {
  id: string;
  state: State;
  owner_id?: string | null;
  level_id?: string | null;
  user_id?: string | null;
}
interface Relationship extends RowDataPacket {
  id: string;
  student_id: string;
  guardian_id: string;
  is_primary: number;
  verified_at: Date | null;
  ended_at: Date | null;
}
interface AvailabilityRow extends RowDataPacket {
  timezone: string;
  weekday: number;
  start_minute: number;
  end_minute: number;
  valid_from: string;
}

function invalid(code: string) { return new BadRequestException({ code }); }
function conflict(code: string) { return new ConflictException({ code }); }
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const clean = (value: string | null | undefined) => value == null ? null : value.trim();
const nameColumn = (kind: Kind) => kind === 'teachers' ? 'display_name' : 'name';

@Injectable()
export class PeopleService {
  constructor(private readonly db: Database) {}

  private scope(kind: Kind, actor: Pick<Actor, 'id' | 'role'>): [string, Value[]] {
    if (actor.role === 'admissions' && kind !== 'teachers') return ['p.owner_id = ?', [actor.id]];
    if (actor.role === 'teacher' && kind === 'teachers') return ["p.user_id = ? AND p.state = 'active'", [actor.id]];
    return ['1=1', []];
  }

  async canReadStudent(connection: PoolConnection, actor: Pick<Actor, 'id' | 'role'>, id: string, lock = false) {
    const [scope, args] = this.scope('students', actor);
    const [[row]] = await connection.execute<Profile[]>(
      'SELECT p.id FROM students p WHERE p.id = ? AND ' + scope + (lock ? ' FOR SHARE' : ''), [id, ...args],
    );
    return Boolean(row);
  }

  private projection(kind: Kind, actor: Actor, detail: boolean) {
    if (kind === 'students') {
      return 'p.id, p.name, p.state, p.level_id, lv.label AS level_name' +
        (detail && actor.role !== 'academic' ? ", DATE_FORMAT(p.birth_date, '%Y-%m-%d') AS birth_date" : '');
    }
    if (kind === 'guardians') return 'p.id, p.name, p.state, p.email, p.phone';
    return 'p.id, p.display_name AS name, p.state' +
      (actor.role === 'admissions' ? '' : ', COALESCE(p.skills, JSON_ARRAY()) AS skills') +
      (['admin', 'ceo', 'academic'].includes(actor.role) ? ', p.user_id' : '');
  }

  private from(kind: Kind) {
    return kind + ' p' + (kind === 'students' ? ' LEFT JOIN levels lv ON lv.id = p.level_id' : '');
  }

  async list(kind: Kind, actor: Actor, query: DirectoryQuery) {
    const [scope, args] = this.scope(kind, actor);
    const conditions = [scope];
    if (query.state) { conditions.push('p.state = ?'); args.push(query.state); }
    const name = 'p.' + nameColumn(kind);
    if (query.q) {
      const q = query.q.trim();
      conditions.push(kind === 'guardians'
        ? '(LOCATE(?, p.name) OR LOCATE(?, p.email) OR LOCATE(?, p.phone))' : 'LOCATE(?, ' + name + ')');
      args.push(...(kind === 'guardians' ? [q, q, q] : [q]));
    }
    const where = ' WHERE ' + conditions.join(' AND ');
    const { page = 1, limit = 25 } = query;
    return this.db.transaction(async connection => {
      const [[count]] = await connection.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS total FROM ' + kind + ' p' + where, args,
      );
      const [items] = await connection.execute<RowDataPacket[]>(
        'SELECT ' + this.projection(kind, actor, false) + ' FROM ' + this.from(kind) + where +
        ' ORDER BY ' + name + ', p.id LIMIT ? OFFSET ?', [...args, limit, (page - 1) * limit],
      );
      return { items, total: Number(count.total), page, limit };
    });
  }

  private async record(db: Selectable, kind: Kind, actor: Actor, id: string, lock = false) {
    const [scope, args] = this.scope(kind, actor);
    const [[row]] = await db.execute<Profile[]>(
      'SELECT p.id, p.state' + (kind === 'teachers' ? ', p.user_id' : ', p.owner_id') +
      (kind === 'students' ? ', p.level_id' : '') + ' FROM ' + kind +
      ' p WHERE p.id = ? AND ' + scope + (lock ? ' FOR UPDATE' : ''), [id, ...args],
    );
    if (!row) throw new NotFoundException();
    return row;
  }

  private async detailRow(db: Selectable, kind: Kind, actor: Actor, id: string) {
    const [scope, args] = this.scope(kind, actor);
    const [[row]] = await db.execute<Profile[]>(
      'SELECT ' + this.projection(kind, actor, true) + ' FROM ' + this.from(kind) + ' WHERE p.id = ? AND ' + scope,
      [id, ...args],
    );
    if (!row) throw new NotFoundException();
    return row;
  }

  async detail(kind: Kind, actor: Actor, id: string) {
    return this.db.transaction(async connection => {
      const row = await this.detailRow(connection, kind, actor, id);
      if (kind === 'teachers' || actor.role === 'academic') return row;
      const student = kind === 'students';
      const otherKind = student ? 'guardians' : 'students';
      const [scope, args] = this.scope(otherKind, actor);
      const [relationships] = await connection.execute<RowDataPacket[]>(
        'SELECT sg.id, sg.student_id, sg.guardian_id, sg.relationship, sg.is_primary, sg.linked_at, sg.verified_at, sg.ended_at, p.name ' +
        'FROM student_guardians sg JOIN ' + otherKind + ' p ON p.id = sg.' + (student ? 'guardian_id' : 'student_id') +
        ' WHERE sg.' + (student ? 'student_id' : 'guardian_id') + ' = ? AND ' + scope +
        ' ORDER BY sg.ended_at IS NOT NULL, sg.is_primary DESC, sg.linked_at DESC', [id, ...args],
      );
      return { ...row, relationships };
    });
  }

  private async insert(connection: PoolConnection, kind: Kind, fields: Fields) {
    const id = randomUUID();
    const keys = Object.keys(fields);
    await connection.execute(
      'INSERT INTO ' + kind + ' (id, ' + keys.join(', ') + ') VALUES (' + ['?', ...keys.map(() => '?')].join(', ') + ')',
      [id, ...Object.values(fields)],
    );
    return id;
  }

  private async update(connection: PoolConnection, kind: Kind, id: string, fields: Fields) {
    const keys = Object.keys(fields);
    if (!keys.length) throw invalid('NO_CHANGES');
    await connection.execute(
      'UPDATE ' + kind + ' SET ' + keys.map(key => key + ' = ?').join(', ') + ' WHERE id = ?',
      [...Object.values(fields), id],
    );
  }

  private async profileFields(connection: PoolConnection, kind: Kind, dto: StudentPatch | GuardianPatch | TeacherPatch, previous?: Profile) {
    const fields: Fields = {};
    if (dto.name !== undefined) fields[nameColumn(kind)] = dto.name.trim();
    if (dto.state !== undefined) fields.state = dto.state;
    if (kind === 'students') {
      const { birth_date, level_id } = dto as StudentPatch;
      if (birth_date !== undefined) {
        if (birth_date && (birth_date > today() || birth_date < '1000-01-01')) throw invalid('INVALID_BIRTH_DATE');
        fields.birth_date = birth_date;
      }
      if (level_id !== undefined) {
        if (level_id && level_id !== previous?.level_id) {
          const [[level]] = await connection.execute<RowDataPacket[]>(
            "SELECT lv.id FROM levels lv JOIN programs p ON p.id = lv.program_id WHERE lv.id = ? AND lv.state = 'active' AND p.state = 'active' FOR SHARE",
            [level_id],
          );
          if (!level) throw invalid('LEVEL_NOT_AVAILABLE');
        }
        fields.level_id = level_id;
      }
    } else if (kind === 'guardians') {
      const { email, phone } = dto as GuardianPatch;
      if (email !== undefined) fields.email = email?.trim().toLowerCase() ?? null;
      if (phone !== undefined) {
        const normalized = phone && normalizeChannel(phone);
        if (normalized && !/^\+?\d+$/.test(normalized)) throw invalid('INVALID_PHONE');
        fields.phone = normalized;
      }
    } else {
      const { user_id, skills } = dto as TeacherPatch;
      if (user_id !== undefined) fields.user_id = user_id?.toLowerCase() ?? null;
      if (skills !== undefined) fields.skills = JSON.stringify([...new Set(skills.map(skill => skill.trim()))]);
    }
    return fields;
  }

  // Account locks also serialize against B3 trial booking. Trial rows retain their original account references.
  private async teacherAccounts(connection: PoolConnection, next?: string | null, old?: string | null) {
    for (const id of [...new Set([next, old].filter((id): id is string => Boolean(id)))].sort()) {
      const [[account]] = await connection.execute<RowDataPacket[]>(
        'SELECT role_id, status FROM users WHERE id = ? FOR UPDATE', [id],
      );
      if (id === next && (!account || account.role_id !== 'teacher' || account.status !== 'active')) {
        throw invalid('TEACHER_ACCOUNT_NOT_AVAILABLE');
      }
    }
  }

  async save(kind: Kind, req: AuthenticatedRequest, dto: StudentPatch | GuardianPatch | TeacherPatch, rawId?: string) {
    const id = rawId?.toLowerCase();
    checkMutation(req);
    const next = kind === 'teachers' ? (dto as TeacherPatch).user_id?.toLowerCase() : undefined;
    try {
      return await this.db.transaction(async connection => {
        const actor = await lockSession(connection, req);
        const initial = kind === 'teachers' && id ? await this.record(connection, kind, actor, id) : undefined;
        if (kind === 'teachers') await this.teacherAccounts(connection, next, initial?.user_id);
        const previous = id ? await this.record(connection, kind, actor, id, true) : undefined;
        if (initial && previous?.user_id !== initial.user_id) throw conflict('PROFILE_CHANGED');
        if (previous && kind === 'guardians') {
          // An Admissions user cannot edit shared contact data for a student outside their assignment.
          const [links] = await connection.execute<RowDataPacket[]>(
            'SELECT s.owner_id FROM student_guardians sg JOIN students s ON s.id = sg.student_id WHERE sg.guardian_id = ? AND sg.ended_at IS NULL',
            [previous.id],
          );
          if (actor.role === 'admissions' && links.some(link => link.owner_id !== actor.id)) throw new NotFoundException();
          if (dto.state === 'archived' && links.length) throw conflict('ACTIVE_GUARDIAN_LINKS');
        }
        if (previous?.user_id && (dto.state === 'archived' ||
          ((dto as TeacherPatch).user_id !== undefined && (next ?? null) !== previous.user_id))) {
          const [[booking]] = await connection.execute<RowDataPacket[]>(
            "SELECT id FROM trials WHERE teacher_id = ? AND status = 'scheduled' LIMIT 1", [previous.user_id],
          );
          if (booking) throw conflict('TEACHER_HAS_TRIALS');
        }
        if (previous && kind === 'teachers' && (dto.state === 'archived' ||
          ((dto as TeacherPatch).user_id !== undefined && (next ?? null) !== previous.user_id))) {
          const [[session]] = await connection.execute<RowDataPacket[]>(
            "SELECT id FROM class_sessions WHERE teacher_id=? AND state='scheduled' LIMIT 1", [previous.id],
          );
          if (session) throw conflict('TEACHER_HAS_SESSIONS');
        }
        const fields = await this.profileFields(connection, kind, dto, previous);
        if (previous) {
          await this.update(connection, kind, previous.id, fields);
          return this.detailRow(connection, kind, actor, previous.id);
        }
        if (kind !== 'teachers') fields.owner_id = actor.role === 'admissions' ? actor.id : null;
        const created = await this.insert(connection, kind, fields);
        return this.detailRow(connection, kind, actor, created);
      }, true);
    } catch (error) {
      if (kind === 'teachers' && error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') {
        throw conflict('TEACHER_ACCOUNT_ALREADY_LINKED');
      }
      throw error;
    }
  }

  private async linkEvent(connection: PoolConnection, link: string, actor: Actor, action: string) {
    await connection.execute(
      'INSERT INTO student_guardian_events (link_id, actor_id, action, created_at) VALUES (?, ?, ?, UTC_TIMESTAMP(3))',
      [link, actor.id, action],
    );
  }

  private async linkRow(connection: PoolConnection, student: string, guardian: string, active = true) {
    const [[row]] = await connection.execute<Relationship[]>(
      'SELECT id, student_id, guardian_id, relationship, is_primary, linked_at, verified_at, ended_at FROM student_guardians ' +
      'WHERE student_id = ? AND guardian_id = ?' + (active ? ' AND ended_at IS NULL' : '') +
      ' ORDER BY ended_at IS NULL DESC, linked_at DESC, id LIMIT 1', [student, guardian],
    );
    return row;
  }

  private async clearPrimary(connection: PoolConnection, student: string, actor: Actor) {
    const [[old]] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM student_guardians WHERE primary_student_id = ?', [student],
    );
    if (old) {
      await connection.execute('UPDATE student_guardians SET is_primary = FALSE WHERE id = ?', [old.id]);
      await this.linkEvent(connection, old.id, actor, 'primary_cleared');
    }
  }

  async createLink(connection: PoolConnection, student: string, guardian: string, actor: Actor, relationship: string, primary = false) {
    if (primary) await this.clearPrimary(connection, student, actor);
    const id = randomUUID();
    await connection.execute(
      'INSERT INTO student_guardians (id, student_id, guardian_id, relationship, is_primary, linked_at) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3))',
      [id, student, guardian, relationship.trim(), primary],
    );
    await this.linkEvent(connection, id, actor, primary ? 'linked_primary' : 'linked');
    return id;
  }

  async relationship(req: AuthenticatedRequest, studentId: string, guardianId: string, dto: LinkInput | LinkPatch | EndLink, action: 'link' | 'update' | 'end') {
    checkMutation(req);
    return this.db.transaction(async connection => {
      const actor = await lockSession(connection, req);
      const student = await this.record(connection, 'students', actor, studentId, true);
      const guardian = await this.record(connection, 'guardians', actor, guardianId, true);
      if (action !== 'end' && (student.state !== 'active' || guardian.state !== 'active')) throw conflict('PROFILE_ARCHIVED');
      const row = await this.linkRow(connection, student.id, guardian.id, action !== 'end');
      if (action === 'link') {
        if (row) throw conflict('LINK_EXISTS');
        const { relationship, is_primary } = dto as LinkInput;
        await this.createLink(connection, student.id, guardian.id, actor, relationship, is_primary);
      } else if (!row) {
        throw new NotFoundException();
      } else if (action === 'end') {
        if (!row.ended_at) {
          await connection.execute(
            'UPDATE student_guardians SET ended_at = UTC_TIMESTAMP(3), end_reason = ? WHERE id = ?',
            [(dto as EndLink).reason.trim(), row.id],
          );
          await this.linkEvent(connection, row.id, actor, 'ended');
        }
      } else {
        const { is_primary, verified } = dto as LinkPatch;
        if (is_primary === undefined && verified === undefined) throw invalid('NO_CHANGES');
        if (is_primary !== undefined && is_primary !== Boolean(row.is_primary)) {
          if (is_primary) await this.clearPrimary(connection, student.id, actor);
          await connection.execute('UPDATE student_guardians SET is_primary = ? WHERE id = ?', [is_primary, row.id]);
          await this.linkEvent(connection, row.id, actor, is_primary ? 'primary_set' : 'primary_cleared');
        }
        if (verified !== undefined && verified !== Boolean(row.verified_at)) {
          await connection.execute(
            'UPDATE student_guardians SET verified_at = IF(?, UTC_TIMESTAMP(3), NULL), verified_by = ? WHERE id = ?',
            [verified, verified ? actor.id : null, row.id],
          );
          await this.linkEvent(connection, row.id, actor, verified ? 'verified' : 'verification_revoked');
        }
      }
      return this.linkRow(connection, student.id, guardian.id, action !== 'end');
    }, true);
  }

  async levels() {
    const [items] = await this.db.pool.query(
      "SELECT lv.id, lv.program_id, lv.label FROM levels lv JOIN programs p ON p.id = lv.program_id WHERE lv.state = 'active' AND p.state = 'active' ORDER BY lv.label",
    );
    return { items };
  }

  async accounts() {
    const [items] = await this.db.pool.query(
      "SELECT u.id, u.display_name AS name FROM users u LEFT JOIN teachers t ON t.user_id = u.id WHERE u.status = 'active' AND u.role_id = 'teacher' AND t.id IS NULL ORDER BY u.display_name",
    );
    return { items };
  }

  private async windows(connection: Selectable, id: string, on?: string) {
    const [items] = await connection.execute(
      "SELECT id, teacher_id, timezone, weekday, start_minute, end_minute, DATE_FORMAT(valid_from, '%Y-%m-%d') AS valid_from, " +
      "DATE_FORMAT(valid_to, '%Y-%m-%d') AS valid_to FROM teacher_availability WHERE teacher_id = ? AND superseded_at IS NULL" +
      (on ? ' AND valid_from <= ? AND (valid_to IS NULL OR valid_to > ?)' : '') +
      ' ORDER BY valid_from, weekday, start_minute', on ? [id, on, on] : [id],
    );
    return { items };
  }

  async availability(actor: Actor, id: string, on?: string) {
    return this.db.transaction(async connection => {
      const profile = await this.record(connection, 'teachers', actor, id);
      return this.windows(connection, profile.id, on);
    });
  }

  async replaceAvailability(req: AuthenticatedRequest, id: string, dto: AvailabilityInput) {
    checkMutation(req);
    const { timezone, effective_on: effective, windows } = dto;
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { throw invalid('INVALID_TIMEZONE'); }
    if (effective < today()) throw invalid('INVALID_EFFECTIVE_DATE');
    for (const [index, window] of windows.entries()) {
      if (!window || window.start_minute >= window.end_minute || window.valid_from < effective ||
        (window.valid_to && window.valid_to <= window.valid_from)) throw invalid('INVALID_AVAILABILITY');
      if (windows.slice(0, index).some(other => other.weekday === window.weekday &&
        other.start_minute < window.end_minute && other.end_minute > window.start_minute &&
        (!other.valid_to || other.valid_to > window.valid_from) &&
        (!window.valid_to || window.valid_to > other.valid_from))) throw conflict('AVAILABILITY_OVERLAP');
    }
    return this.db.transaction(async connection => {
      const actor = await lockSession(connection, req);
      const profile = await this.record(connection, 'teachers', actor, id, true);
      if (profile.state !== 'active') throw conflict('PROFILE_ARCHIVED');
      const [replaced] = await connection.execute<AvailabilityRow[]>(
        "SELECT id, timezone, weekday, start_minute, end_minute, DATE_FORMAT(valid_from, '%Y-%m-%d') AS valid_from " +
        'FROM teacher_availability WHERE teacher_id = ? AND superseded_at IS NULL AND (valid_to IS NULL OR valid_to > ?)',
        [profile.id, effective],
      );
      await connection.execute(
        'UPDATE teacher_availability SET superseded_at = UTC_TIMESTAMP(3) WHERE teacher_id = ? AND superseded_at IS NULL AND (valid_to IS NULL OR valid_to > ?)',
        [profile.id, effective],
      );
      const retained = replaced.filter(window => window.valid_from < effective).map(window => ({ ...window, valid_to: effective }));
      const newRows = [...retained, ...windows.map(window => ({ ...window, timezone }))];
      for (const window of newRows) {
        await connection.execute(
          'INSERT INTO teacher_availability (id, teacher_id, timezone, weekday, start_minute, end_minute, valid_from, valid_to) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [randomUUID(), profile.id, window.timezone, window.weekday, window.start_minute, window.end_minute, window.valid_from, window.valid_to ?? null],
        );
      }
      return this.windows(connection, profile.id);
    }, true);
  }

  async convert(connection: PoolConnection, actor: Actor, lead: RowDataPacket, dto: RequestConversion) {
    if ((dto.student_id && dto.student_name) || (dto.guardian_id && dto.guardian_name)) throw invalid('CHOOSE_LINK_OR_CREATE');
    const input = [dto.student_id?.toLowerCase() ?? null, clean(dto.student_name), dto.guardian_id?.toLowerCase() ?? null,
      clean(dto.guardian_name), clean(dto.relationship)];
    const fingerprint = createHmac('sha256', config.csrfSecret).update(JSON.stringify(input)).digest();
    const [[prior]] = await connection.execute<RowDataPacket[]>(
      'SELECT student_id, guardian_id, link_id, fingerprint FROM lead_people WHERE lead_id = ?', [lead.id],
    );
    if (prior) {
      await this.record(connection, 'students', actor, prior.student_id);
      await this.record(connection, 'guardians', actor, prior.guardian_id);
      if (!fingerprint.equals(prior.fingerprint)) throw conflict('PEOPLE_ALREADY_LINKED');
      return { student_id: prior.student_id, guardian_id: prior.guardian_id, link_id: prior.link_id, state: 'PENDING_ENROLLMENT' };
    }
    if (lead.status !== 'TRIAL_ATTENDED') throw conflict('INVALID_STATE');
    const owner_id = lead.owner_id ?? (actor.role === 'admissions' ? actor.id : null);
    let studentId: string;
    if (dto.student_id) {
      const student = await this.record(connection, 'students', actor, dto.student_id, true);
      if (student.state !== 'active') throw conflict('PROFILE_ARCHIVED');
      studentId = student.id;
    } else {
      const name = dto.student_name?.trim() || lead.learner_name;
      if (!name) throw invalid('STUDENT_NAME_REQUIRED');
      studentId = await this.insert(connection, 'students', { name, owner_id });
    }
    let guardianId: string;
    if (dto.guardian_id) {
      const guardian = await this.record(connection, 'guardians', actor, dto.guardian_id, true);
      if (guardian.state !== 'active') throw conflict('PROFILE_ARCHIVED');
      guardianId = guardian.id;
    } else {
      const channel = normalizeChannel(lead.channel);
      guardianId = await this.insert(connection, 'guardians', {
        name: dto.guardian_name?.trim() || lead.contact_name, owner_id,
        email: channel.includes('@') ? channel : null, phone: channel.includes('@') ? null : channel,
      });
    }
    const existing = await this.linkRow(connection, studentId, guardianId);
    let linkId = existing?.id;
    if (!linkId) {
      const [[primary]] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM student_guardians WHERE primary_student_id = ?', [studentId],
      );
      linkId = await this.createLink(connection, studentId, guardianId, actor, dto.relationship ?? 'guardian', !primary);
    }
    await connection.execute(
      'INSERT INTO lead_people (lead_id, student_id, guardian_id, link_id, actor_id, fingerprint, created_at) VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))',
      [lead.id, studentId, guardianId, linkId, actor.id, fingerprint],
    );
    await connection.execute(
      "INSERT INTO lead_events (lead_id, actor_id, kind, details, created_at) VALUES (?, ?, 'lead.people_linked', ?, UTC_TIMESTAMP(3))",
      [lead.id, actor.id, JSON.stringify({ state: 'PENDING_ENROLLMENT' })],
    );
    return { student_id: studentId, guardian_id: guardianId, link_id: linkId, state: 'PENDING_ENROLLMENT' };
  }
}

const idPipe = new ParseUUIDPipe({ version: '4' });
const grant = (permission: string) => SetMetadata('permission', permission);

@ApiTags('People')
@ApiCookieAuth()
@UseGuards(SessionGuard, PermissionGuard)
@Controller()
export class PeopleController {
  constructor(private readonly people: PeopleService) {}

  @Get('students') @grant('student.read')
  students(@Req() req: AuthenticatedRequest, @Query() query: DirectoryQuery) {
    return this.people.list('students', req.session.actor, query);
  }

  @Get('students/:id') @grant('student.read')
  student(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string) {
    return this.people.detail('students', req.session.actor, id);
  }

  @Post('students') @grant('student.manage')
  createStudent(@Req() req: AuthenticatedRequest, @Body() dto: StudentInput) {
    return this.people.save('students', req, dto);
  }

  @Patch('students/:id') @grant('student.manage')
  updateStudent(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string, @Body() dto: StudentPatch) {
    return this.people.save('students', req, dto, id);
  }

  @Get('guardians') @grant('guardian.read')
  guardians(@Req() req: AuthenticatedRequest, @Query() query: DirectoryQuery) {
    return this.people.list('guardians', req.session.actor, query);
  }

  @Get('guardians/:id') @grant('guardian.read')
  guardian(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string) {
    return this.people.detail('guardians', req.session.actor, id);
  }

  @Post('guardians') @grant('guardian.manage')
  createGuardian(@Req() req: AuthenticatedRequest, @Body() dto: GuardianInput) {
    return this.people.save('guardians', req, dto);
  }

  @Patch('guardians/:id') @grant('guardian.manage')
  updateGuardian(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string, @Body() dto: GuardianPatch) {
    return this.people.save('guardians', req, dto, id);
  }

  @Post('students/:id/guardians') @grant('people.relationship.manage')
  link(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string, @Body() dto: LinkInput) {
    return this.people.relationship(req, id, dto.guardian_id, dto, 'link');
  }

  @Patch('students/:id/guardians/:guardian') @grant('people.relationship.manage')
  updateLink(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string,
    @Param('guardian', idPipe) guardian: string, @Body() dto: LinkPatch) {
    return this.people.relationship(req, id, guardian, dto, 'update');
  }

  @Post('students/:id/guardians/:guardian/end') @grant('people.relationship.manage')
  endLink(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string,
    @Param('guardian', idPipe) guardian: string, @Body() dto: EndLink) {
    return this.people.relationship(req, id, guardian, dto, 'end');
  }

  @Get('teachers') @grant('teacher.read')
  teachers(@Req() req: AuthenticatedRequest, @Query() query: DirectoryQuery) {
    return this.people.list('teachers', req.session.actor, query);
  }

  @Get('teachers/:id') @grant('teacher.read')
  teacher(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string) {
    return this.people.detail('teachers', req.session.actor, id);
  }

  @Post('teachers') @grant('teacher.manage')
  createTeacher(@Req() req: AuthenticatedRequest, @Body() dto: TeacherInput) {
    return this.people.save('teachers', req, dto);
  }

  @Patch('teachers/:id') @grant('teacher.manage')
  updateTeacher(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string, @Body() dto: TeacherPatch) {
    return this.people.save('teachers', req, dto, id);
  }

  @Get('teachers/:id/availability') @grant('teacher.availability.read')
  availability(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string, @Query() query: AvailabilityQuery) {
    return this.people.availability(req.session.actor, id, query.on);
  }

  @Put('teachers/:id/availability') @grant('teacher.manage')
  replaceAvailability(@Req() req: AuthenticatedRequest, @Param('id', idPipe) id: string, @Body() dto: AvailabilityInput) {
    return this.people.replaceAvailability(req, id, dto);
  }

  @Get('levels') @grant('student.read')
  levels() { return this.people.levels(); }

  @Get('people/teacher-accounts') @grant('teacher.manage')
  accounts() { return this.people.accounts(); }
}
