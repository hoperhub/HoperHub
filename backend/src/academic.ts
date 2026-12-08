import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, Get, Headers, HttpCode, Injectable,
  NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, SetMetadata, UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { Actor } from './auth.service';
import { checkMutation, lockSession, PermissionGuard, SessionGuard, type AuthenticatedRequest } from './controllers';
import { Database } from './database';
import { Assignment, Attendance, CatalogEntry, CatalogPatch, ClassInput, ClassPatch, ClassQuery,
  EndEnrollment, Enroll, EnrollmentQuery, Lesson, Placement, Schedule, SessionChange, SessionQuery, SingleSchedule, Slot } from './academic-dto';
import { expandWeekly, isoWeekday, localDay, localTime, shiftDay, utc } from './academic-time';

type Connection = PoolConnection | Database['pool'];
type Value = string | number | Date | Buffer | null;
type Row = RowDataPacket;
const fail = (code: string) => new ConflictException({ code });
const bad = (code: string) => new BadRequestException({ code });
const grant = (permission: string) => SetMetadata('permission', permission);
const uuid = new ParseUUIDPipe({ version: '4' });
const school = (actor: Actor) => ['admin', 'ceo', 'academic'].includes(actor.role);
const dayExpr = (column: string) => "DATE(DATE_ADD(" + column + ", INTERVAL 7 HOUR))";
const within = (alias: string) => alias + '.from_on <= ? AND (' + alias + '.to_on IS NULL OR ' + alias + '.to_on > ?)';

async function rows(db: Connection, sql: string, args: Value[] = []) {
  const [result] = await db.execute<Row[]>(sql, args);
  return result;
}
async function one(db: Connection, sql: string, args: Value[] = []) {
  return (await rows(db, sql, args))[0];
}
async function required(db: Connection, sql: string, args: Value[] = []) {
  const row = await one(db, sql, args);
  if (!row) throw new NotFoundException();
  return row;
}
async function event(db: PoolConnection, actor: Actor, type: string, id: string, action: string, details: object) {
  await db.execute(
    'INSERT INTO academic_events(target_type,target_id,actor_id,action,details,created_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',
    [type, id, actor.id, action, JSON.stringify(details)],
  );
}
function filter(conditions: string[], args: Value[], column: string, value?: Value) {
  if (value !== undefined) { conditions.push(column + ' = ?'); args.push(value); }
}

@Injectable()
export class AcademicService {
  constructor(private readonly db: Database) {}

  async write<T>(req: AuthenticatedRequest, work: (db: PoolConnection, actor: Actor) => Promise<T>) {
    checkMutation(req);
    return this.db.transaction(async db => {
      // Serialize academic writes at pilot scale. Lock before accounts/Lead rows.
      await db.execute('SELECT id FROM academic_lock WHERE id=1 FOR UPDATE');
      const actor = await lockSession(db, req);
      return work(db, actor);
    }, true);
  }

  async replay<T>(db: PoolConnection, actor: Actor, action: string, key: string | undefined, dto: object, work: () => Promise<T>) {
    if (!key || !/^[A-Za-z0-9_-]{16,120}$/.test(key)) throw bad('INVALID_IDEMPOTENCY_KEY');
    const hash = createHash('sha256').update(key).digest();
    const fingerprint = createHash('sha256').update(JSON.stringify(dto)).digest();
    const old = await one(db, 'SELECT fingerprint,result FROM academic_requests WHERE actor_id=? AND action=? AND request_hash=?',
      [actor.id, action, hash]);
    if (old) {
      if (!fingerprint.equals(old.fingerprint)) throw fail('IDEMPOTENCY_CONFLICT');
      return old.result as T;
    }
    const result = await work();
    await db.execute('INSERT INTO academic_requests VALUES (?,?,?,?,?)', [actor.id, action, hash, fingerprint, JSON.stringify(result)]);
    return result;
  }

  async page(fields: string, table: string, conditions: string[], args: Value[], order: string, page = 1, limit = 25) {
    const where = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
    return this.db.transaction(async db => {
      const count = await one(db, 'SELECT COUNT(*) AS n FROM ' + table + where, args);
      const items = await rows(db, 'SELECT ' + fields + ' FROM ' + table + where + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
        [...args, limit, (page - 1) * limit]);
      return { items, total: Number(count.n), page, limit };
    });
  }

  async programs() {
    return { items: await rows(this.db.pool, 'SELECT id,code,name_vi AS name,name_en,state FROM programs ORDER BY name_vi') };
  }

  async catalogLevels() {
    return { items: await rows(this.db.pool, 'SELECT id,program_id,code,label,state FROM levels ORDER BY label') };
  }

  saveCatalog(req: AuthenticatedRequest, kind: 'programs' | 'levels', dto: CatalogEntry | CatalogPatch, id?: string) {
    return this.write(req, async db => {
      try {
        if (!id) {
          const entry = dto as CatalogEntry;
          const created = randomUUID();
          if (kind === 'programs') {
            if (entry.program_id) throw bad('UNEXPECTED_PROGRAM');
            await db.execute('INSERT INTO programs(id,code,slug,name_vi,name_en) VALUES (?,?,?,?,?)',
              [created, entry.code, entry.code, entry.name.trim(), (entry.name_en ?? entry.name).trim()]);
          } else {
            if (!entry.program_id || entry.name_en) throw bad('INVALID_LEVEL');
            await this.activeProgram(db, entry.program_id);
            await db.execute('INSERT INTO levels(id,program_id,code,label) VALUES (?,?,?,?)',
              [created, entry.program_id, entry.code, entry.name.trim()]);
          }
          return { id: created };
        }
        const patch = dto as CatalogPatch;
        if (kind === 'levels' && patch.name_en) throw bad('INVALID_LEVEL');
        await required(db, 'SELECT id FROM ' + kind + ' WHERE id=?', [id]);
        if (kind === 'programs') await db.execute(
          'UPDATE programs SET name_vi=COALESCE(?,name_vi),name_en=COALESCE(?,name_en),state=COALESCE(?,state) WHERE id=?',
          [patch.name?.trim() ?? null, patch.name_en?.trim() ?? null, patch.state ?? null, id],
        );
        else await db.execute('UPDATE levels SET label=COALESCE(?,label),state=COALESCE(?,state) WHERE id=?',
          [patch.name?.trim() ?? null, patch.state ?? null, id]);
        return { id };
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') throw fail('CATALOG_CODE_EXISTS');
        throw error;
      }
    });
  }

  private async activeProgram(db: Connection, id: string) {
    if (!await one(db, "SELECT id FROM programs WHERE id=? AND state='active' FOR SHARE", [id])) throw bad('PROGRAM_NOT_AVAILABLE');
  }

  private teacherClasses(actor: Actor, args: Value[]) {
    if (actor.role !== 'teacher') return '1=1';
    const today = localDay();
    args.push(actor.id, today, today);
    return "EXISTS (SELECT 1 FROM teacher_assignments ta JOIN teachers t ON t.id=ta.teacher_id WHERE ta.class_id=c.id AND t.state='active' AND t.user_id=? AND " + within('ta') + ')';
  }

  classes(actor: Actor, query: ClassQuery) {
    const args: Value[] = [];
    const conditions = [this.teacherClasses(actor, args)];
    filter(conditions, args, 'c.program_id', query.program_id);
    filter(conditions, args, 'c.state', query.state);
    if (query.q) { conditions.push('LOCATE(?,c.name)'); args.push(query.q.trim()); }
    return this.page('c.*,p.name_vi AS program_name,l.label AS level_name',
      'classes c JOIN programs p ON p.id=c.program_id LEFT JOIN levels l ON l.id=c.level_id',
      conditions, args, 'c.name,c.id', query.page, query.limit);
  }

  private roster(db: Connection, classId: string, day: string, owner?: string) {
    return rows(db,
      'SELECT DISTINCT s.id AS student_id,s.name FROM memberships m JOIN enrollments e ON e.id=m.enrollment_id JOIN students s ON s.id=e.student_id ' +
      'WHERE m.class_id=? AND ' + within('m') + ' AND e.start_on<=? AND (e.end_on IS NULL OR e.end_on>?)' +
      (owner ? ' AND s.owner_id=?' : '') + ' ORDER BY s.name,s.id',
      [classId, day, day, day, day, ...(owner ? [owner] : [])]);
  }

  classDetail(actor: Actor, id: string) {
    return this.db.transaction(async db => {
      const args: Value[] = [id];
      const scope = this.teacherClasses(actor, args);
      const row = await required(db, 'SELECT c.*,p.name_vi AS program_name,l.label AS level_name FROM classes c JOIN programs p ON p.id=c.program_id LEFT JOIN levels l ON l.id=c.level_id WHERE c.id=? AND ' + scope, args);
      const roster = await this.roster(db, id, localDay(), actor.role === 'admissions' ? actor.id : undefined);
      const assignments = school(actor) ? await rows(db,
        "SELECT a.id,a.teacher_id,t.display_name AS name,DATE_FORMAT(a.from_on,'%Y-%m-%d') AS from_on,DATE_FORMAT(a.to_on,'%Y-%m-%d') AS to_on FROM teacher_assignments a JOIN teachers t ON t.id=a.teacher_id WHERE a.class_id=? ORDER BY a.from_on DESC", [id]) : [];
      return { ...row, roster, assignments };
    });
  }

  saveClass(req: AuthenticatedRequest, dto: ClassInput | ClassPatch, id?: string) {
    return this.write(req, async db => {
      if (!id) {
        const input = dto as ClassInput;
        await this.activeProgram(db, input.program);
        if (input.level_id && !await one(db, "SELECT id FROM levels WHERE id=? AND program_id=? AND state='active' FOR SHARE", [input.level_id, input.program])) {
          throw bad('LEVEL_NOT_AVAILABLE');
        }
        if (input.kind === 'ONE_TO_ONE' && input.capacity !== 1) throw bad('ONE_TO_ONE_CAPACITY');
        const created = randomUUID();
        await db.execute('INSERT INTO classes(id,program_id,level_id,name,kind,capacity) VALUES (?,?,?,?,?,?)',
          [created, input.program, input.level_id ?? null, input.name.trim(), input.kind, input.capacity]);
        return { id: created };
      }
      const patch = dto as ClassPatch;
      const row = await required(db, 'SELECT * FROM classes WHERE id=?', [id]);
      if (row.kind === 'ONE_TO_ONE' && patch.capacity !== undefined && patch.capacity !== 1) throw bad('ONE_TO_ONE_CAPACITY');
      if (patch.capacity !== undefined && patch.capacity < row.capacity) await this.capacity(db, id, localDay(), null, patch.capacity);
      if (patch.state === 'archived') {
        if (await one(db, "SELECT id FROM class_sessions WHERE class_id=? AND state='scheduled' LIMIT 1", [id]) ||
          await one(db, 'SELECT id FROM memberships WHERE class_id=? AND (to_on IS NULL OR to_on>?) LIMIT 1', [id, localDay()])) throw fail('CLASS_IN_USE');
      }
      await db.execute('UPDATE classes SET name=COALESCE(?,name),capacity=COALESCE(?,capacity),state=COALESCE(?,state) WHERE id=?',
        [patch.name?.trim() ?? null, patch.capacity ?? null, patch.state ?? null, id]);
      return { id };
    });
  }

  assign(req: AuthenticatedRequest, classId: string, dto: Assignment, key?: string) {
    return this.write(req, (db, actor) => this.replay(db, actor, 'assignment:' + classId, key, dto,
      () => this.assignTeacher(db, actor, classId, dto)));
  }

  async assignTeacher(db: PoolConnection, actor: Actor, classId: string, dto: Assignment) {
      const cls = await required(db, 'SELECT state FROM classes WHERE id=?', [classId]);
      if (cls.state !== 'active' || dto.starts < localDay()) throw fail('INVALID_ASSIGNMENT');
      await required(db, "SELECT id FROM teachers WHERE id=? AND state='active' FOR SHARE", [dto.teacher_id]);
      const old = await one(db, "SELECT id,DATE_FORMAT(from_on,'%Y-%m-%d') AS start,teacher_id FROM teacher_assignments WHERE class_id=? AND to_on IS NULL", [classId]);
      if (old && old.start >= dto.starts) throw fail('ASSIGNMENT_DATE_CONFLICT');
      if (old) await db.execute('UPDATE teacher_assignments SET to_on=? WHERE id=?', [dto.starts, old.id]);
      const id = randomUUID();
      await db.execute('INSERT INTO teacher_assignments(id,class_id,teacher_id,from_on) VALUES (?,?,?,?)',
        [id, classId, dto.teacher_id, dto.starts]);
      await event(db, actor, 'class', classId, 'assignment', { previous: old?.id, id, ...dto });
      return { id };
  }

  enrollments(actor: Actor, query: EnrollmentQuery) {
    const conditions: string[] = [];
    const args: Value[] = [];
    if (actor.role === 'admissions') filter(conditions, args, 's.owner_id', actor.id);
    filter(conditions, args, 'e.student_id', query.student_id);
    filter(conditions, args, 'e.program_id', query.program_id);
    filter(conditions, args, 'e.state', query.state);
    if (query.class_id) {
      conditions.push('EXISTS (SELECT 1 FROM memberships m WHERE m.enrollment_id=e.id AND m.class_id=?)');
      args.push(query.class_id);
    }
    return this.page("e.id,e.student_id,e.program_id,e.lead_id,e.state,s.name AS student_name,p.name_vi AS program_name,DATE_FORMAT(e.start_on,'%Y-%m-%d') AS start_on,DATE_FORMAT(e.end_on,'%Y-%m-%d') AS end_on",
      'enrollments e JOIN students s ON s.id=e.student_id JOIN programs p ON p.id=e.program_id',
      conditions, args, 'e.start_on DESC,e.id', query.page, query.limit);
  }

  async enrollment(actor: Actor, id: string) {
    return this.db.transaction(async db => {
      const enrollment = await this.enrollmentRow(db, actor, id);
      const memberships = await rows(db, "SELECT m.id,m.class_id,c.name AS class_name,DATE_FORMAT(m.from_on,'%Y-%m-%d') AS from_on,DATE_FORMAT(m.to_on,'%Y-%m-%d') AS to_on FROM memberships m JOIN classes c ON c.id=m.class_id WHERE m.enrollment_id=? ORDER BY m.from_on DESC", [id]);
      const { owner_id: _, ...projection } = enrollment;
      return { ...projection, memberships };
    });
  }

  enrollmentRow(db: Connection, actor: Actor, id: string) {
    return required(db,
      "SELECT e.id,e.student_id,e.program_id,e.lead_id,e.state,s.owner_id,s.state AS student_state,s.name AS student_name,DATE_FORMAT(e.start_on,'%Y-%m-%d') AS start_on,DATE_FORMAT(e.end_on,'%Y-%m-%d') AS end_on " +
      'FROM enrollments e JOIN students s ON s.id=e.student_id WHERE e.id=?' + (actor.role === 'admissions' ? ' AND s.owner_id=?' : ''),
      [id, ...(actor.role === 'admissions' ? [actor.id] : [])]);
  }

  private async capacity(db: PoolConnection, classId: string, start: string, end: string | null, maximum: number) {
    const periods = await rows(db,
      "SELECT DATE_FORMAT(from_on,'%Y-%m-%d') AS starts, DATE_FORMAT(to_on,'%Y-%m-%d') AS ends FROM memberships WHERE class_id=? AND (to_on IS NULL OR to_on>?)" +
      (end ? ' AND from_on<?' : ''), end ? [classId, start, end] : [classId, start]);
    const changes = new Map<string, number>();
    const add = (day: string, delta: number) => changes.set(day, (changes.get(day) ?? 0) + delta);
    for (const period of periods) {
      add(period.starts < start ? start : period.starts, 1);
      if (period.ends) add(period.ends, -1);
    }
    let used = 0;
    for (const day of [...changes.keys()].sort()) {
      used += changes.get(day)!;
      if (used > maximum) throw fail('CAPACITY_CONFLICT');
    }
  }

  async placement(db: PoolConnection, actor: Actor, enrollment: Row, classId: string, day: string) {
    const cls = await required(db, 'SELECT * FROM classes WHERE id=?', [classId]);
    if (cls.state !== 'active' || cls.program_id !== enrollment.program_id || enrollment.student_state !== 'active' ||
      enrollment.state !== 'active' || day < enrollment.start_on || day < localDay() || (enrollment.end_on && day >= enrollment.end_on)) {
      throw fail('INVALID_PLACEMENT');
    }
    const last = await one(db,
      "SELECT id,class_id,DATE_FORMAT(from_on,'%Y-%m-%d') AS starts,DATE_FORMAT(to_on,'%Y-%m-%d') AS ends FROM memberships WHERE enrollment_id=? ORDER BY from_on DESC LIMIT 1",
      [enrollment.id]);
    if (last?.class_id === classId && last.starts <= day && (!last.ends || last.ends > day)) {
      return { id: last.id, enrollment_id: enrollment.id, class_id: classId, from_on: last.starts, to_on: last.ends };
    }
    if (last && (last.starts >= day || (last.ends && last.ends > day))) throw fail('PLACEMENT_DATE_CONFLICT');
    if (last && !last.ends) {
      if (await one(db, "SELECT id FROM class_sessions WHERE class_id=? AND state<>'cancelled' AND starts_at < UTC_TIMESTAMP(3) AND " + dayExpr('starts_at') + ' >= ? LIMIT 1', [last.class_id, day])) {
        throw fail('HISTORICAL_ROSTER_LOCKED');
      }
      await db.execute('UPDATE memberships SET to_on=? WHERE id=?', [day, last.id]);
    }
    if (await one(db, "SELECT id FROM class_sessions WHERE class_id=? AND state<>'cancelled' AND starts_at < UTC_TIMESTAMP(3) AND " + dayExpr('starts_at') + ' >= ? LIMIT 1', [classId, day])) {
      throw fail('HISTORICAL_ROSTER_LOCKED');
    }
    await this.capacity(db, classId, day, enrollment.end_on, cls.capacity - 1);
    const id = randomUUID();
    await db.execute('INSERT INTO memberships(id,enrollment_id,class_id,from_on,to_on) VALUES (?,?,?,?,?)',
      [id, enrollment.id, classId, day, enrollment.end_on]);
    await event(db, actor, 'enrollment', enrollment.id, 'placement', { previous: last?.id, id, class_id: classId, from_on: day });
    return { id, enrollment_id: enrollment.id, class_id: classId, from_on: day, to_on: enrollment.end_on };
  }

  place(req: AuthenticatedRequest, enrollmentId: string, dto: Placement, key?: string) {
    return this.write(req, async (db, actor) => {
      const enrollment = await this.enrollmentRow(db, actor, enrollmentId);
      return this.replay(db, actor, 'placement:' + enrollmentId, key, dto,
        () => this.placement(db, actor, enrollment, dto.class_id, dto.starts ?? localDay()));
    });
  }

  async enroll(db: PoolConnection, actor: Actor, student: string, cls: string, day: string, leadId?: string, expectedProgram?: string) {
    const classroom = await required(db, 'SELECT program_id FROM classes WHERE id=?', [cls]);
    if (expectedProgram && expectedProgram !== classroom.program_id) throw fail('PROGRAM_MISMATCH');
    await this.activeProgram(db, classroom.program_id);
    const record = await required(db, 'SELECT id,state FROM students WHERE id=?' + (actor.role === 'admissions' ? ' AND owner_id=?' : '') + ' FOR SHARE',
      [student, ...(actor.role === 'admissions' ? [actor.id] : [])]);
    if (record.state !== 'active') throw fail('PROFILE_ARCHIVED');
    if (await one(db, "SELECT id FROM enrollments WHERE student_id=? AND program_id=? AND (end_on IS NULL OR end_on>?) LIMIT 1",
      [student, classroom.program_id, day])) throw fail('ENROLLMENT_EXISTS');
    const id = randomUUID();
    await db.execute('INSERT INTO enrollments(id,student_id,program_id,lead_id,start_on) VALUES (?,?,?,?,?)',
      [id, student, classroom.program_id, leadId ?? null, day]);
    const data = await this.enrollmentRow(db, actor, id);
    const membership = await this.placement(db, actor, data, cls, day);
    return { id, student_id: student, program_id: classroom.program_id, lead_id: leadId ?? null, start_on: day, end_on: null, state: 'active', membership };
  }

  manualEnrollment(req: AuthenticatedRequest, dto: Enroll, key?: string) {
    return this.write(req, (db, actor) => this.replay(db, actor, 'enrollment', key, dto,
      () => this.enroll(db, actor, dto.student_id, dto.class_id, dto.starts ?? localDay())));
  }

  endEnrollment(req: AuthenticatedRequest, id: string, dto: EndEnrollment) {
    return this.write(req, async (db, actor) => {
      const enrollment = await this.enrollmentRow(db, actor, id);
      if (enrollment.state !== 'active' || dto.ends <= enrollment.start_on || dto.ends < localDay()) throw fail('INVALID_STATE');
      const last = await one(db, "SELECT id,class_id,DATE_FORMAT(from_on,'%Y-%m-%d') AS starts,DATE_FORMAT(to_on,'%Y-%m-%d') AS ends FROM memberships WHERE enrollment_id=? ORDER BY from_on DESC LIMIT 1", [id]);
      if (last?.starts >= dto.ends) throw fail('PLACEMENT_DATE_CONFLICT');
      if (last && (!last.ends || last.ends > dto.ends)) {
        if (await one(db, "SELECT id FROM class_sessions WHERE class_id=? AND state<>'cancelled' AND starts_at<UTC_TIMESTAMP(3) AND " + dayExpr('starts_at') + '>=? LIMIT 1', [last.class_id, dto.ends])) {
          throw fail('HISTORICAL_ROSTER_LOCKED');
        }
        await db.execute('UPDATE memberships SET to_on=? WHERE id=?', [dto.ends, last.id]);
      }
      await db.execute('UPDATE enrollments SET end_on=?,state=? WHERE id=?', [dto.ends, dto.state, id]);
      await event(db, actor, 'enrollment', id, dto.state, { end_on: dto.ends, reason: dto.reason.trim() });
      return { id, state: dto.state, end_on: dto.ends };
    });
  }

  private sessionScope(actor: Actor, args: Value[]) {
    if (actor.role !== 'teacher') return '1=1';
    args.push(actor.id);
    return "s.teacher_user_id=? AND EXISTS (SELECT 1 FROM teachers t WHERE t.id=s.teacher_id AND t.state='active')";
  }

  sessions(actor: Actor, query: SessionQuery) {
    const args: Value[] = [];
    const conditions = [this.sessionScope(actor, args)];
    const from = query.from ?? localDay();
    conditions.push('s.starts_at>=?', 's.starts_at<?');
    args.push(utc(from + 'T00:00'), utc(shiftDay(from, query.days ?? 7) + 'T00:00'));
    filter(conditions, args, 's.class_id', query.class_id);
    filter(conditions, args, 's.teacher_id', query.teacher_id);
    if (query.incomplete === 'true') conditions.push("s.state='scheduled'");
    const fields = "s.id,s.class_id,s.teacher_id,c.name AS class_name,t.display_name AS teacher_name,s.state,s.version," +
      "DATE_FORMAT(DATE_ADD(s.starts_at,INTERVAL 7 HOUR),'%Y-%m-%dT%H:%i') AS starts,DATE_FORMAT(DATE_ADD(s.ends_at,INTERVAL 7 HOUR),'%Y-%m-%dT%H:%i') AS ends";
    return this.page(fields, 'class_sessions s JOIN classes c ON c.id=s.class_id JOIN teachers t ON t.id=s.teacher_id',
      conditions, args, 's.starts_at,s.id', query.page, query.limit);
  }

  private session(db: Connection, actor: Actor, id: string) {
    const args: Value[] = [id];
    const scope = this.sessionScope(actor, args);
    return required(db, 'SELECT s.*,c.name AS class_name,t.display_name AS teacher_name FROM class_sessions s JOIN classes c ON c.id=s.class_id JOIN teachers t ON t.id=s.teacher_id WHERE s.id=? AND ' + scope, args);
  }

  sessionDetail(actor: Actor, id: string) {
    return this.db.transaction(db => this.sessionDto(db, actor, id));
  }

  private async sessionDto(db: Connection, actor: Actor, id: string) {
    const session = await this.session(db, actor, id);
    const roster = await this.roster(db, session.class_id, localDay(session.starts_at));
    const attendance = await rows(db, 'SELECT student_id,status FROM attendance WHERE session_id=? ORDER BY student_id', [id]);
    const note = await one(db, 'SELECT body FROM lesson_notes WHERE session_id=?', [id]);
    return {
      id, class_id: session.class_id, teacher_id: session.teacher_id, class_name: session.class_name,
      teacher_name: session.teacher_name, starts: localTime(session.starts_at), ends: localTime(session.ends_at),
      state: session.state, version: session.version, makeup_for: session.makeup_for, roster, attendance, note: note?.body ?? '',
      writable: this.editWindow(session),
    };
  }

  private editWindow(session: Row) {
    const now = Date.now();
    return session.state !== 'cancelled' && now >= +session.starts_at && now <= +session.ends_at + 7 * 86400000;
  }

  private slot(starts: string, ends: string) {
    const start = utc(starts);
    const end = utc(ends);
    return { start, end };
  }

  private async teacherFor(db: PoolConnection, classId: string, date: string, teacherId?: string) {
    if (!teacherId) {
      const assignment = await one(db, 'SELECT teacher_id FROM teacher_assignments WHERE class_id=? AND ' +
        "from_on<=? AND (to_on IS NULL OR to_on>?)", [classId, date, date]);
      if (!assignment) throw fail('TEACHER_NOT_ASSIGNED');
      teacherId = String(assignment.teacher_id);
    }
    const initial = await required(db, 'SELECT id,user_id FROM teachers WHERE id=?', [teacherId]);
    if (initial.user_id) {
      const account = await one(db, "SELECT id FROM users WHERE id=? AND status='active' AND role_id='teacher' FOR UPDATE", [initial.user_id]);
      if (!account) throw fail('TEACHER_NOT_AVAILABLE');
    }
    const teacher = await required(db, 'SELECT id,user_id,state FROM teachers WHERE id=? FOR SHARE', [teacherId]);
    if (teacher.state !== 'active' || teacher.user_id !== initial.user_id) throw fail('TEACHER_NOT_AVAILABLE');
    return teacher;
  }

  private async verifySlot(db: PoolConnection, cls: string, start: Date, end: Date, teacherId?: string, exclude?: string) {
    if (+start <= Date.now() || end <= start || +end - +start > 720 * 60000) throw bad('INVALID_SESSION_SLOT');
    const day = localDay(start);
    const teacher = await this.teacherFor(db, cls, day, teacherId);
    if (await one(db,
      "SELECT id FROM class_sessions WHERE state<>'cancelled' AND starts_at<? AND ends_at>? " +
      'AND (class_id=? OR teacher_id=? OR teacher_user_id=?)' + (exclude ? ' AND id<>?' : '') + ' LIMIT 1',
      [end, start, cls, teacher.id, teacher.user_id, ...(exclude ? [exclude] : [])])) throw fail('SCHEDULE_CONFLICT');
    if (teacher.user_id && await one(db,
      "SELECT id FROM trials WHERE teacher_id=? AND status='scheduled' AND starts_at<? AND ends_at>? LIMIT 1",
      [teacher.user_id, end, start])) throw fail('SCHEDULE_CONFLICT');

    const configured = await rows(db,
      "SELECT timezone,weekday,start_minute,end_minute,DATE_FORMAT(valid_from,'%Y-%m-%d') AS starts,DATE_FORMAT(valid_to,'%Y-%m-%d') AS ends " +
      'FROM teacher_availability WHERE teacher_id=? AND superseded_at IS NULL', [teacher.id]);
    const availability = configured.filter(window => {
      const projected = this.inZone(start, window.timezone);
      return projected.day >= window.starts && (!window.ends || projected.day < window.ends);
    });
    if (configured.length && !availability.some(window => {
      const first = this.inZone(start, window.timezone);
      const last = this.inZone(end, window.timezone);
      const boundary = last.day === first.day ? last.minute : last.minute === 0 && last.day === shiftDay(first.day, 1) ? 1440 : Infinity;
      return isoWeekday(first.day) === window.weekday && first.minute >= window.start_minute && boundary <= window.end_minute;
    })) throw fail('TEACHER_OUTSIDE_AVAILABILITY');
    return teacher;
  }

  private inZone(date: Date, timeZone: string) {
    const [day, time] = new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date).split(' ');
    const [hour, minute] = time.split(':').map(Number);
    return { day, minute: hour * 60 + minute };
  }

  private async insertSession(db: PoolConnection, actor: Actor, cls: string, start: Date, end: Date,
    schedule: string | null, makeup: string | null, teacherId?: string) {
    const teacher = await this.verifySlot(db, cls, start, end, teacherId);
    const id = randomUUID();
    await db.execute('INSERT INTO class_sessions(id,class_id,teacher_id,teacher_user_id,schedule_id,makeup_for,starts_at,ends_at) VALUES (?,?,?,?,?,?,?,?)',
      [id, cls, teacher.id, teacher.user_id, schedule, makeup, start, end]);
    await event(db, actor, 'session', id, makeup ? 'makeup' : 'created', { starts: start, ends: end, teacher_id: teacher.id, schedule, makeup });
    return id;
  }

  generate(req: AuthenticatedRequest, dto: Schedule | SingleSchedule, key?: string) {
    return this.write(req, (db, actor) => this.replay(db, actor, 'schedule', key, dto, async () => {
      const cls = await required(db, 'SELECT state FROM classes WHERE id=?', [dto.class_id]);
      if (cls.state !== 'active') throw fail('CLASS_ARCHIVED');
      const weeks = dto.weeks ?? 1;
      const day = 'starts' in dto ? dto.starts.slice(0, 10) : dto.starts_on;
      let slots: { start: Date; end: Date }[];
      let rules: object;
      if ('starts' in dto) {
        const initial = this.slot(dto.starts, dto.ends);
        slots = Array.from({ length: weeks }, (_, index) => ({
          start: new Date(+initial.start + index * 7 * 86400000), end: new Date(+initial.end + index * 7 * 86400000),
        }));
        rules = { weekday: isoWeekday(day), starts: dto.starts, ends: dto.ends };
      } else {
        slots = expandWeekly(day, weeks, dto.rules);
        rules = dto.rules ?? [1, 3, 5].map(weekday => ({ weekday, time: '18:00', duration_minutes: 60 }));
      }
      if (!slots.length || slots.length > 252) throw bad('INVALID_SESSION_BATCH');
      const id = randomUUID();
      await db.execute('INSERT INTO class_schedules VALUES (?,?,?,?,?,?)',
        [id, dto.class_id, day, localDay(slots.at(-1)!.start), 'Asia/Ho_Chi_Minh', JSON.stringify(rules)]);
      const sessions: string[] = [];
      for (const { start, end } of slots) sessions.push(await this.insertSession(db, actor, dto.class_id, start, end, id, null));
      return { id, sessions };
    }));
  }

  change(req: AuthenticatedRequest, id: string, dto: SessionChange, key?: string) {
    return this.write(req, (db, actor) => this.replay(db, actor, 'session-change:' + id, key, dto, async () => {
      const session = await this.session(db, actor, id);
      if (session.version !== dto.version) throw fail('STALE_VERSION');
      if (session.state !== 'scheduled') throw fail('SESSION_LOCKED');
      const scheduling = dto.action !== 'complete';
      if (scheduling && (+session.starts_at <= Date.now() ||
        await one(db, 'SELECT session_id FROM attendance WHERE session_id=? LIMIT 1', [id]) ||
        await one(db, 'SELECT session_id FROM lesson_notes WHERE session_id=?', [id]))) throw fail('SESSION_LOCKED');
      if (dto.action === 'complete' && +session.ends_at > Date.now()) throw fail('INVALID_STATE');
      if ((dto.action === 'reschedule') !== Boolean(dto.starts && dto.ends) ||
        (dto.action !== 'reschedule' && (dto.starts || dto.ends)) ||
        (dto.action === 'substitute') !== Boolean(dto.teacher_id)) throw bad('INVALID_CHANGE');
      let start = session.starts_at as Date;
      let end = session.ends_at as Date;
      let teacher = session.teacher_id;
      let user = session.teacher_user_id;
      let state = session.state;
      if (dto.action === 'cancel' || dto.action === 'complete') state = dto.action === 'cancel' ? 'cancelled' : 'completed';
      else {
        if (dto.starts && dto.ends) ({ start, end } = this.slot(dto.starts, dto.ends));
        const selected = await this.verifySlot(db, session.class_id, start, end, dto.teacher_id ?? session.teacher_id, id);
        teacher = selected.id;
        user = selected.user_id;
      }
      await db.execute('UPDATE class_sessions SET starts_at=?,ends_at=?,teacher_id=?,teacher_user_id=?,state=?,version=version+1 WHERE id=?',
        [start, end, teacher, user, state, id]);
      await event(db, actor, 'session', id, dto.action, { reason: dto.reason.trim(),
        before: { starts: session.starts_at, ends: session.ends_at, teacher: session.teacher_id, state: session.state },
        after: { starts: start, ends: end, teacher, state } });
      return { id, version: dto.version + 1, state };
    }));
  }

  makeup(req: AuthenticatedRequest, id: string, dto: Slot, key?: string) {
    return this.write(req, (db, actor) => this.replay(db, actor, 'makeup:' + id, key, dto, async () => {
      const session = await this.session(db, actor, id);
      if (session.state !== 'cancelled' || await one(db, 'SELECT id FROM class_sessions WHERE makeup_for=?', [id])) {
        throw fail('MAKEUP_NOT_AVAILABLE');
      }
      const cls = await required(db, 'SELECT state FROM classes WHERE id=?', [session.class_id]);
      if (cls.state !== 'active') throw fail('CLASS_ARCHIVED');
      const { start, end } = this.slot(dto.starts, dto.ends);
      return { id: await this.insertSession(db, actor, session.class_id, start, end, null, id) };
    }));
  }

  async history(actor: Actor, id: string, page = 1, limit = 25) {
    await this.session(this.db.pool, actor, id);
    return this.page('CAST(id AS CHAR) AS id,actor_id,action,details,created_at', 'academic_events',
      ["target_type='session'", 'target_id=?'], [id], 'id DESC', page, limit);
  }

  log(req: AuthenticatedRequest, id: string, dto: Attendance | Lesson) {
    return this.write(req, async (db, actor) => {
      const session = await this.session(db, actor, id);
      if (session.version !== dto.version) throw fail('STALE_VERSION');
      if (!this.editWindow(session)) throw fail('SESSION_LOCKED');
      if ('entries' in dto) {
        const roster = new Set((await this.roster(db, session.class_id, localDay(session.starts_at))).map(row => row.student_id));
        const entries = dto.entries.map(entry => ({ student_id: entry.student_id.toLowerCase(), status: entry.status }));
        if (new Set(entries.map(entry => entry.student_id)).size !== entries.length) throw bad('DUPLICATE_STUDENT');
        if (entries.some(entry => !roster.has(entry.student_id))) throw bad('STUDENT_NOT_ON_ROSTER');
        const previous = await rows(db, 'SELECT student_id,status FROM attendance WHERE session_id=?', [id]);
        await db.execute('DELETE FROM attendance WHERE session_id=?', [id]);
        for (const entry of entries) await db.execute('INSERT INTO attendance VALUES (?,?,?)', [id, entry.student_id, entry.status]);
        await event(db, actor, 'session', id, 'attendance', { before: previous, after: entries });
      } else {
        const previous = await one(db, 'SELECT body FROM lesson_notes WHERE session_id=?', [id]);
        const note = dto.note.trim();
        await db.execute('INSERT INTO lesson_notes VALUES (?,?) ON DUPLICATE KEY UPDATE body=?', [id, note, note]);
        await event(db, actor, 'session', id, 'lesson_note', { before: previous?.body ?? null, after: note });
      }
      await db.execute('UPDATE class_sessions SET version=version+1 WHERE id=?', [id]);
      return this.sessionDto(db, actor, id);
    });
  }
}

@ApiTags('Academic Operations')
@ApiCookieAuth()
@UseGuards(SessionGuard, PermissionGuard)
@Controller()
export class AcademicController {
  constructor(private readonly academic: AcademicService) {}

  @Get('programs') @grant('catalog.read')
  programs() { return this.academic.programs(); }
  @Get('catalog/levels') @grant('catalog.read')
  levels() { return this.academic.catalogLevels(); }
  @Post('programs') @grant('catalog.manage')
  program(@Req() req: AuthenticatedRequest, @Body() dto: CatalogEntry) {
    return this.academic.saveCatalog(req, 'programs', dto);
  }
  @Patch('programs/:id') @grant('catalog.manage')
  editProgram(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: CatalogPatch) {
    return this.academic.saveCatalog(req, 'programs', dto, id);
  }
  @Post('levels') @grant('catalog.manage')
  addLevel(@Req() req: AuthenticatedRequest, @Body() dto: CatalogEntry) {
    return this.academic.saveCatalog(req, 'levels', dto);
  }
  @Patch('levels/:id') @grant('catalog.manage')
  editLevel(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: CatalogPatch) {
    return this.academic.saveCatalog(req, 'levels', dto, id);
  }
  @Get('classes') @grant('class.read')
  classes(@Req() req: AuthenticatedRequest, @Query() dto: ClassQuery) {
    return this.academic.classes(req.session.actor, dto);
  }
  @Get('classes/:id') @grant('class.read')
  classDetail(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string) {
    return this.academic.classDetail(req.session.actor, id);
  }
  @Post('classes') @grant('class.manage')
  createClass(@Req() req: AuthenticatedRequest, @Body() dto: ClassInput) {
    return this.academic.saveClass(req, dto);
  }
  @Patch('classes/:id') @grant('class.manage')
  editClass(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: ClassPatch) {
    return this.academic.saveClass(req, dto, id);
  }
  @Post('classes/:id/assignments') @grant('class.manage')
  assign(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: Assignment, @Headers('idempotency-key') key?: string) {
    return this.academic.assign(req, id, dto, key);
  }
  @Get('enrollments') @grant('enrollment.read')
  enrollments(@Req() req: AuthenticatedRequest, @Query() dto: EnrollmentQuery) {
    return this.academic.enrollments(req.session.actor, dto);
  }
  @Get('enrollments/:id') @grant('enrollment.read')
  enrollment(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string) {
    return this.academic.enrollment(req.session.actor, id);
  }
  @Post('enrollments') @grant('enrollment.place')
  enroll(@Req() req: AuthenticatedRequest, @Body() dto: Enroll, @Headers('idempotency-key') key?: string) {
    return this.academic.manualEnrollment(req, dto, key);
  }
  @Post('enrollments/:id/place') @HttpCode(200) @grant('enrollment.place')
  place(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: Placement, @Headers('idempotency-key') key?: string) {
    return this.academic.place(req, id, dto, key);
  }
  @Post('enrollments/:id/end') @HttpCode(200) @grant('class.manage')
  end(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: EndEnrollment) {
    return this.academic.endEnrollment(req, id, dto);
  }
  @Get('sessions') @grant('schedule.read')
  sessions(@Req() req: AuthenticatedRequest, @Query() dto: SessionQuery) {
    return this.academic.sessions(req.session.actor, dto);
  }
  @Get('sessions/:id') @grant('schedule.read')
  session(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string) {
    return this.academic.sessionDetail(req.session.actor, id);
  }
  @Post('class-schedules') @grant('schedule.manage')
  schedule(@Req() req: AuthenticatedRequest, @Body() dto: Schedule, @Headers('idempotency-key') key?: string) {
    return this.academic.generate(req, dto, key);
  }
  @Post('sessions') @grant('schedule.manage')
  create(@Req() req: AuthenticatedRequest, @Body() dto: SingleSchedule, @Headers('idempotency-key') key?: string) {
    return this.academic.generate(req, dto, key);
  }
  @Post('sessions/:id/reschedule') @HttpCode(200) @grant('schedule.manage')
  change(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: SessionChange, @Headers('idempotency-key') key?: string) {
    return this.academic.change(req, id, dto, key);
  }
  @Post('sessions/:id/makeup') @grant('schedule.manage')
  makeup(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: Slot, @Headers('idempotency-key') key?: string) {
    return this.academic.makeup(req, id, dto, key);
  }
  @Get('sessions/:id/history') @grant('schedule.manage')
  history(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string) {
    return this.academic.history(req.session.actor, id);
  }
  @Put('sessions/:id/attendance') @grant('attendance.write')
  attendance(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: Attendance) {
    return this.academic.log(req, id, dto);
  }
  @Put('sessions/:id/lesson-log') @grant('lesson_note.write')
  lesson(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: Lesson) {
    return this.academic.log(req, id, dto);
  }
}
