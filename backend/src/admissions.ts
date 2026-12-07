import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Headers, HttpCode,
  NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, SetMetadata, UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { Actor } from './auth.service';
import { checkMutation, lockSession, PermissionGuard, SessionGuard, type AuthenticatedRequest } from './controllers';
import { Database } from './database';
import security from './security.cjs';
import { normalizeChannel } from './public-intake';
import { PeopleService } from './people';
import { AcademicService } from './academic';
import { localDay } from './academic-time';
import type { Response } from 'express';
import { CreateLead, CreateTrial, LeadQuery, RequestConversion, TrialQuery, UpdateLead, UpdateTrial, type LeadStatus } from './admissions-dto';

type Binding = string | number | Date | null;
interface LeadRow extends RowDataPacket {
  id: string;
  status: LeadStatus;
  owner_id: string | null;
  program_id: string;
}
interface TrialRow extends RowDataPacket {
  id: string;
  lead_id: string;
  teacher_id: string;
  starts: Date;
  ends: Date;
  status: string;
  version: number;
}

const leadFields = 'l.id, l.reference, l.contact_name, l.learner_name, l.program_id, l.owner_id, l.status, l.source, l.created_at, l.next_follow_up_at';
const trialFields = 't.id, t.teacher_id, u.display_name AS teacher_name, t.starts_at AS starts, t.ends_at AS ends, t.status, t.version';
const staffTrialFields = ', t.lead_id, t.outcome, t.feedback';
const trialJoin = 'trials t JOIN leads l ON l.id = t.lead_id JOIN users u ON u.id = t.teacher_id';

function invalidState() {
  return new ConflictException({ code: 'INVALID_STATE', message: 'Thao tác không hợp lệ với trạng thái hiện tại.' });
}

function dates(from?: string, to?: string) {
  if (from && to && new Date(from) >= new Date(to)) throw new BadRequestException({ code: 'INVALID_DATE_RANGE' });
}

class Filters {
  private clauses: string[] = [];
  readonly args: Binding[] = [];
  add(clause: string, ...args: Binding[]) {
    this.clauses.push(clause);
    this.args.push(...args);
  }
  equal(column: string, value: string | undefined) {
    if (value !== undefined) this.add(column + ' = ?', value);
  }
  range(column: string, from?: string, to?: string) {
    dates(from, to);
    if (from) this.add(column + ' >= ?', new Date(from));
    if (to) this.add(column + ' < ?', new Date(to));
  }
  get where() {
    return this.clauses.length ? ' WHERE ' + this.clauses.join(' AND ') : '';
  }
}

@ApiTags('CRM and Admissions')
@ApiCookieAuth()
@UseGuards(SessionGuard, PermissionGuard)
@Controller()
export class AdmissionsController {
  constructor(private readonly db: Database, private readonly people: PeopleService, private readonly academic: AcademicService) {}

  private async page(fields: string, tables: string, filters: Filters, order: string, page = 1, limit = 25) {
    return this.db.transaction(async connection => {
      const [[count]] = await connection.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS total FROM ' + tables + filters.where, filters.args,
      );
      const [items] = await connection.execute<RowDataPacket[]>(
        'SELECT ' + fields + ' FROM ' + tables + filters.where + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
        [...filters.args, limit, (page - 1) * limit],
      );
      return { items, total: Number(count.total), page, limit };
    });
  }

  private leadScope(actor: Actor, filters: Filters) {
    if (actor.role === 'admissions') filters.equal('l.owner_id', actor.id);
  }

  private trialScope(actor: Actor, filters: Filters) {
    this.leadScope(actor, filters);
    if (actor.role === 'teacher') filters.equal('t.teacher_id', actor.id);
  }

  private async lead(connection: PoolConnection, actor: Actor, id: string, lock = false) {
    const filters = new Filters();
    filters.equal('l.id', id);
    this.leadScope(actor, filters);
    const [[row]] = await connection.execute<LeadRow[]>(
      'SELECT ' + leadFields + ', l.channel, l.availability, l.locale, l.consent_version, l.consented_at FROM leads l' +
      filters.where + (lock ? ' FOR UPDATE' : ''), filters.args,
    );
    if (!row) throw new NotFoundException();
    return row;
  }

  private async event(connection: PoolConnection, lead: string, actor: Actor, kind: string, options: {
    note?: string; from?: LeadStatus; to?: LeadStatus; details?: object;
  } = {}) {
    await connection.execute(
      'INSERT INTO lead_events (lead_id, actor_id, kind, note, from_status, to_status, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))',
      [lead, actor.id, kind, options.note?.trim() ?? null, options.from ?? null, options.to ?? null,
        options.details ? JSON.stringify(options.details) : null],
    );
  }

  private async activeProgram(connection: PoolConnection, id: string) {
    const [[row]] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM programs WHERE id = ? AND state = 'active' FOR SHARE", [id],
    );
    if (!row) throw new BadRequestException({ code: 'PROGRAM_NOT_AVAILABLE' });
  }

  @Get('leads')
  @SetMetadata('permission', 'lead.read')
  leads(@Req() req: AuthenticatedRequest, @Query() query: LeadQuery) {
    const filters = new Filters();
    this.leadScope(req.session.actor, filters);
    filters.equal('l.status', query.status);
    filters.equal('l.owner_id', query.owner_id);
    filters.equal('l.program_id', query.program_id);
    filters.equal('l.source', query.source);
    filters.range('l.created_at', query.from, query.to);
    if (query.q) {
      const term = query.q.trim();
      filters.add('(LOCATE(?, l.reference) OR LOCATE(?, l.contact_name) OR LOCATE(?, l.learner_name))', term, term, term);
    }
    return this.page(leadFields, 'leads l', filters, 'l.created_at DESC, l.id', query.page, query.limit);
  }

  @Get('leads/:id')
  @SetMetadata('permission', 'lead.read')
  detail(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.db.transaction(async connection => {
      const row = await this.lead(connection, req.session.actor, id);
      const [history] = await connection.execute<RowDataPacket[]>(
        'SELECT CAST(e.id AS CHAR) AS id, e.actor_id, u.display_name AS actor_name, e.kind, e.note, e.from_status, e.to_status, e.details, e.created_at FROM lead_events e JOIN users u ON u.id = e.actor_id WHERE e.lead_id = ? ORDER BY e.id DESC LIMIT 20',
        [id],
      );
      const [[staged]] = await connection.execute<RowDataPacket[]>('SELECT lead_id FROM lead_people WHERE lead_id = ?', [id]);
      return { ...row, history, conversion: row.status === 'ENROLLED' ? 'ENROLLED'
        : row.status !== 'TRIAL_ATTENDED' ? 'NOT_READY' : staged ? 'PENDING_ENROLLMENT' : 'READY_FOR_PEOPLE' };
    });
  }

  @Get('admissions/options')
  @SetMetadata('permission', 'lead.manage')
  async options(@Req() req: AuthenticatedRequest) {
    const [programs] = await this.db.pool.query("SELECT id, name_vi AS label FROM programs WHERE state = 'active' ORDER BY name_vi");
    const [teachers] = await this.db.pool.query(
      "SELECT u.id, t.display_name AS name FROM users u JOIN teachers t ON t.user_id = u.id WHERE u.status = 'active' AND u.role_id = 'teacher' AND t.state = 'active' ORDER BY t.display_name",
    );
    const [operators] = security.hasPermission(req.session.actor.role, 'lead.assign')
      ? await this.db.pool.query("SELECT id, display_name AS name FROM users WHERE status = 'active' AND role_id = 'admissions' ORDER BY display_name")
      : [[]];
    return { programs, teachers, operators };
  }

  @Post('leads')
  @SetMetadata('permission', 'lead.manage')
  createLead(@Req() req: AuthenticatedRequest, @Body() dto: CreateLead) {
    checkMutation(req);
    return this.db.transaction(async connection => {
      const actor = await lockSession(connection, req);
      await this.activeProgram(connection, dto.program_id);
      const id = randomUUID();
      await connection.execute(
        "INSERT INTO leads (id, reference, contact_name, channel, learner_name, program_id, owner_id, source, locale, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'vi', 'NEW', UTC_TIMESTAMP(3))",
        [id, 'LD-' + randomUUID(), dto.contact.trim(), normalizeChannel(dto.channel), dto.learner?.trim() ?? null,
          dto.program_id, actor.role === 'admissions' ? actor.id : null, dto.source ?? 'MANUAL'],
      );
      await this.event(connection, id, actor, 'lead.created', { to: 'NEW' });
      return { id, status: 'NEW' };
    });
  }

  @Patch('leads/:id')
  @SetMetadata('permission', 'lead.manage')
  updateLead(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateLead) {
    checkMutation(req);
    return this.db.transaction(async connection => {
      const actor = await lockSession(connection, req);
      if (dto.assigned !== undefined && !security.hasPermission(actor.role, 'lead.assign')) throw new ForbiddenException();
      if (dto.assigned) {
        const [[assignee]] = await connection.execute<RowDataPacket[]>(
          "SELECT id FROM users WHERE id = ? AND status = 'active' AND role_id = 'admissions' FOR SHARE", [dto.assigned],
        );
        if (!assignee) throw new BadRequestException({ code: 'ASSIGNEE_NOT_AVAILABLE' });
      }
      const lead = await this.lead(connection, actor, id, true);
      if (lead.status === 'LOST' || lead.status === 'ENROLLED') throw invalidState();
      if (dto.status && dto.close && dto.status !== 'LOST') throw invalidState();
      const target = dto.close ? 'LOST' : dto.status;
      if (target === 'CONTACTED') {
        if (!['NEW', 'NO_SHOW'].includes(lead.status) || !dto.note) throw invalidState();
      } else if (target === 'LOST') {
        if (lead.status === 'TRIAL_SCHEDULED' || !dto.close) throw invalidState();
      } else if (target) {
        throw invalidState();
      }
      const changes: string[] = [];
      const args: Binding[] = [];
      const set = (field: string, value: Binding) => { changes.push(field + ' = ?'); args.push(value); };
      if (dto.contact !== undefined) set('contact_name', dto.contact.trim());
      if (dto.channel !== undefined) set('channel', normalizeChannel(dto.channel));
      if (dto.learner !== undefined) set('learner_name', dto.learner?.trim() ?? null);
      if (dto.program_id !== undefined && dto.program_id !== lead.program_id) {
        if (!['NEW', 'CONTACTED'].includes(lead.status)) throw invalidState();
        await this.activeProgram(connection, dto.program_id);
        set('program_id', dto.program_id);
      }
      if (dto.next_follow_up_at !== undefined) set('next_follow_up_at', dto.next_follow_up_at ? new Date(dto.next_follow_up_at) : null);
      if (dto.assigned !== undefined && dto.assigned !== lead.owner_id) {
        set('owner_id', dto.assigned);
        await this.event(connection, id, actor, 'lead.assigned', { details: { from: lead.owner_id, to: dto.assigned } });
      }
      if (target) {
        set('status', target);
        await this.event(connection, id, actor, 'lead.status', { from: lead.status, to: target, note: dto.close });
      }
      if (dto.note) await this.event(connection, id, actor, 'lead.consultation', { note: dto.note });
      if (dto.next_follow_up_at !== undefined) {
        await this.event(connection, id, actor, 'lead.follow_up', { details: { from: lead.next_follow_up_at, to: dto.next_follow_up_at } });
      }
      if (changes.length) {
        await connection.execute('UPDATE leads SET ' + changes.join(', ') + ' WHERE id = ?', [...args, id]);
      }
      if (dto.contact !== undefined || dto.channel !== undefined || dto.learner !== undefined || dto.program_id !== undefined) {
        await this.event(connection, id, actor, 'lead.edited');
      }
      return { id, status: target ?? lead.status };
    });
  }

  @Post('leads/:id/convert')
  @HttpCode(200)
  @SetMetadata('permission', 'admission.convert')
  @ApiResponse({ status: 200, description: 'People staged only when class_id is omitted' })
  @ApiResponse({ status: 201, description: 'Enrollment and class placement committed' })
  async conversion(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: RequestConversion,
    @Headers('idempotency-key') key: string | undefined, @Res({ passthrough: true }) response: Response) {
    if (dto.starts && !dto.class_id) throw new BadRequestException({ code: 'CLASS_REQUIRED' });
    const result = await this.academic.write(req, async (connection, actor) => {
      const lead = await this.lead(connection, actor, id, true);
      if (!dto.class_id) return this.people.convert(connection, actor, lead, dto);
      const classId = dto.class_id;
      const receipt = await this.academic.replay(connection, actor, 'conversion:' + lead.id, key, dto, async () => {
        if (lead.status !== 'TRIAL_ATTENDED') throw invalidState();
        const [[staged]] = await connection.execute<RowDataPacket[]>(
          'SELECT lp.student_id,lp.guardian_id,s.owner_id AS student_owner,g.owner_id AS guardian_owner,g.state AS guardian_state,sg.ended_at ' +
          'FROM lead_people lp JOIN students s ON s.id=lp.student_id JOIN guardians g ON g.id=lp.guardian_id ' +
          'JOIN student_guardians sg ON sg.id=lp.link_id WHERE lp.lead_id=? FOR SHARE', [lead.id],
        );
        if (staged && actor.role === 'admissions' && (staged.student_owner !== actor.id || staged.guardian_owner !== actor.id)) {
          throw new NotFoundException();
        }
        if (staged && (staged.ended_at || staged.guardian_state !== 'active')) {
          throw new ConflictException({ code: 'GUARDIAN_LINK_INACTIVE' });
        }
        if (staged && (dto.student_id || dto.guardian_id || dto.student_name || dto.guardian_name || dto.relationship)) {
          throw new ConflictException({ code: 'PEOPLE_ALREADY_LINKED' });
        }
        const linked = staged ?? await this.people.convert(connection, actor, lead, dto);
        const enrollment = await this.academic.enroll(connection, actor, linked.student_id, classId,
          dto.starts ?? localDay(), lead.id, lead.program_id);
        await connection.execute("UPDATE leads SET status='ENROLLED' WHERE id=?", [lead.id]);
        await this.event(connection, lead.id, actor, 'lead.enrolled', {
          from: 'TRIAL_ATTENDED', to: 'ENROLLED', details: { enrollment_id: enrollment.id, class_id: classId },
        });
        return enrollment;
      });
      // Recheck the current Student scope even on a replay after Lead reassignment.
      if (actor.role === 'admissions') {
        const [[student]] = await connection.execute<RowDataPacket[]>('SELECT id FROM students WHERE id=? AND owner_id=?',
          [receipt.student_id, actor.id]);
        if (!student) throw new NotFoundException();
      }
      return receipt;
    });
    if (dto.class_id) response.status(201);
    return result;
  }

  @Get('trials')
  @SetMetadata('permission', 'trial.read')
  trials(@Req() req: AuthenticatedRequest, @Query() query: TrialQuery) {
    const actor = req.session.actor;
    if (actor.role === 'teacher' && query.lead_id) throw new ForbiddenException();
    const filters = new Filters();
    this.trialScope(actor, filters);
    filters.equal('t.lead_id', query.lead_id);
    filters.equal('t.teacher_id', query.teacher_id);
    filters.equal('t.status', query.status);
    filters.range('t.starts_at', query.from, query.to);
    return this.page(trialFields + (actor.role === 'teacher' ? '' : staffTrialFields), trialJoin, filters,
      't.starts_at DESC, t.id', query.page, query.limit);
  }

  @Get('trials/:id')
  @SetMetadata('permission', 'trial.read')
  async trialDetail(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    const filters = new Filters();
    filters.equal('t.id', id);
    this.trialScope(req.session.actor, filters);
    const [[row]] = await this.db.pool.execute<RowDataPacket[]>(
      'SELECT ' + trialFields + (req.session.actor.role === 'teacher' ? '' : staffTrialFields) +
      ' FROM ' + trialJoin + filters.where, filters.args,
    );
    if (!row) throw new NotFoundException();
    return row;
  }

  private async slot(connection: PoolConnection, teacher: string, start: Date, end: Date, exclude = '') {
    if (end <= start || start.getTime() <= Date.now()) throw new BadRequestException({ code: 'INVALID_TRIAL_SLOT' });
    // Both create and reschedule serialize on this account row before checking overlaps.
    const [[availableTeacher]] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ? AND role_id = 'teacher' AND status = 'active' FOR UPDATE", [teacher],
    );
    if (!availableTeacher) throw new BadRequestException({ code: 'TEACHER_NOT_AVAILABLE' });
    const [[profile]] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM teachers WHERE user_id = ? AND state = 'active'", [teacher],
    );
    if (!profile) throw new BadRequestException({ code: 'TEACHER_NOT_AVAILABLE' });
    const [[clash]] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM trials WHERE teacher_id = ? AND status = 'scheduled' AND starts_at < ? AND ends_at > ? AND id <> ? LIMIT 1",
      [teacher, end, start, exclude],
    );
    if (clash) throw new ConflictException({ code: 'SCHEDULE_CONFLICT', message: 'Giáo viên đã có lịch thử trùng giờ.' });
    const [[classClash]] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM class_sessions WHERE teacher_user_id=? AND state<>'cancelled' AND starts_at<? AND ends_at>? LIMIT 1",
      [teacher, end, start],
    );
    if (classClash) throw new ConflictException({ code: 'SCHEDULE_CONFLICT', message: 'Giáo viên đã có lịch lớp trùng giờ.' });
  }

  @Post('trials')
  @SetMetadata('permission', 'trial.manage')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async createTrial(@Req() req: AuthenticatedRequest, @Body() dto: CreateTrial, @Headers('idempotency-key') key?: string) {
    checkMutation(req);
    if (!key || !/^[A-Za-z0-9_-]{16,120}$/.test(key)) throw new BadRequestException({ code: 'INVALID_IDEMPOTENCY_KEY' });
    const leadId = dto.lead_id.toLowerCase();
    const teacherId = dto.teacher_id.toLowerCase();
    const start = new Date(dto.starts);
    const end = new Date(dto.ends);
    const keyHash = createHash('sha256').update(key).digest();
    const fingerprint = createHash('sha256').update(JSON.stringify([leadId, teacherId, start, end])).digest();
    const findReplay = async (connection: PoolConnection, actor: Actor) => {
      const [[existing]] = await connection.execute<(RowDataPacket & { id: string; fingerprint: Buffer })[]>(
        'SELECT id, fingerprint FROM trials WHERE created_by = ? AND request_key = ?', [actor.id, keyHash],
      );
      if (!existing) return;
      if (!fingerprint.equals(existing.fingerprint)) throw new ConflictException({ code: 'IDEMPOTENCY_CONFLICT' });
      return { id: existing.id };
    };
    try {
      return await this.db.transaction(async connection => {
        const actor = await lockSession(connection, req);
        const lead = await this.lead(connection, actor, leadId, true);
        const replay = await findReplay(connection, actor);
        if (replay) return replay;
        if (!['CONTACTED', 'NO_SHOW'].includes(lead.status)) throw invalidState();
        await this.slot(connection, teacherId, start, end);
        const id = randomUUID();
        await connection.execute(
          "INSERT INTO trials (id, lead_id, teacher_id, starts_at, ends_at, status, request_key, fingerprint, created_by) VALUES (?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)",
          [id, leadId, teacherId, start, end, keyHash, fingerprint, actor.id],
        );
        await connection.execute("UPDATE leads SET status = 'TRIAL_SCHEDULED' WHERE id = ?", [leadId]);
        await this.event(connection, leadId, actor, 'trial.scheduled', {
          from: lead.status, to: 'TRIAL_SCHEDULED', details: { id, teacher_id: teacherId, starts: start, ends: end },
        });
        return { id };
      }, true);
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'ER_DUP_ENTRY') throw error;
      // Different Lead rows can race on the same caller key. Recheck scope after the losing insert rolls back.
      return this.db.transaction(async connection => {
        const actor = await lockSession(connection, req);
        await this.lead(connection, actor, leadId);
        const replay = await findReplay(connection, actor);
        if (!replay) throw invalidState();
        return replay;
      });
    }
  }

  @Patch('trials/:id')
  @SetMetadata('permission', 'trial.manage')
  updateTrial(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateTrial) {
    checkMutation(req);
    return this.db.transaction(async connection => {
      const actor = await lockSession(connection, req);
      const filters = new Filters();
      filters.equal('t.id', id);
      this.trialScope(actor, filters);
      const [[link]] = await connection.execute<RowDataPacket[]>(
        'SELECT t.lead_id FROM ' + trialJoin + filters.where, filters.args,
      );
      if (!link) throw new NotFoundException();
      const lead = await this.lead(connection, actor, link.lead_id, true);
      const [[trial]] = await connection.execute<TrialRow[]>(
        'SELECT id, lead_id, teacher_id, starts_at AS starts, ends_at AS ends, status, version FROM trials WHERE id = ? FOR UPDATE', [id],
      );
      if (trial.version !== dto.version) throw new ConflictException({ code: 'VERSION_CONFLICT' });
      if (trial.status !== 'scheduled' || lead.status !== 'TRIAL_SCHEDULED') throw invalidState();
      const before = { teacher_id: trial.teacher_id, starts: trial.starts, ends: trial.ends };
      let after = before;
      let status = trial.status;
      let target: LeadStatus = lead.status;
      if (dto.action === 'reschedule') {
        if (!dto.starts || !dto.ends || dto.outcome || dto.feedback) throw new BadRequestException();
        after = { teacher_id: dto.teacher_id?.toLowerCase() ?? trial.teacher_id, starts: new Date(dto.starts), ends: new Date(dto.ends) };
        await this.slot(connection, after.teacher_id, after.starts, after.ends, id);
      } else {
        if (dto.starts || dto.ends || dto.teacher_id || (dto.action === 'complete' && !dto.outcome)) throw new BadRequestException();
        if (dto.action !== 'cancel' && trial.starts.getTime() > Date.now()) throw invalidState();
        [status, target] = dto.action === 'complete' ? ['completed', 'TRIAL_ATTENDED']
          : dto.action === 'mark_absent' ? ['absent', 'NO_SHOW'] : ['cancelled', 'CONTACTED'];
      }
      const outcome = dto.outcome?.trim() ?? null;
      const feedback = dto.feedback?.trim() ?? null;
      await connection.execute(
        'UPDATE trials SET teacher_id = ?, starts_at = ?, ends_at = ?, status = ?, outcome = ?, feedback = ?, version = version + 1 WHERE id = ?',
        [after.teacher_id, after.starts, after.ends, status, outcome, feedback, id],
      );
      await connection.execute('UPDATE leads SET status = ? WHERE id = ?', [target, lead.id]);
      await this.event(connection, lead.id, actor, 'trial.' + dto.action, {
        from: lead.status, to: target, details: { id, before, after, outcome, feedback },
      });
      return { id, lead_id: lead.id, ...after, status, outcome, feedback, version: trial.version + 1 };
    }, true);
  }
}
