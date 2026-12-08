import { BadRequestException, Controller, ForbiddenException, Get, Query, Req, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { shiftDay, utc } from './academic-time';
import type { Actor } from './auth.service';
import { PermissionGuard, SessionGuard, type AuthenticatedRequest } from './controllers';
import { Database } from './database';
import { ReportQuery, SectionQuery } from './reporting-dto';
import { ratio, reportRange, sectionAccess, type Section } from './reporting-rules';

type Range = ReturnType<typeof reportRange>;
type Arg = string | Date;
type Metric = { key: string; value: number | null };
type Chart = { key: string; rows: { label: string; value: number }[] };
type Queue = { key: string; rows: { id: string; label: string; at: Date | string; state?: string }[] };
type Currency = { currency: string; collected: string; allocated: string; outstanding: string; unapplied: string; overdue: number };
type Result = { key: Section; metrics: Metric[]; charts: Chart[]; queues: Queue[]; by_currency?: Currency[] };

async function select<T extends object>(db: PoolConnection, sql: string, args: Arg[] = []) {
  const [rows] = await db.execute<(RowDataPacket & T)[]>(sql, args);
  return rows;
}

class Where {
  private predicates: string[] = [];
  readonly args: Arg[] = [];
  add(predicate: string, ...args: Arg[]) {
    this.predicates.push(predicate);
    this.args.push(...args);
    return this;
  }
  match(column: string, value?: string) { return value ? this.add(column + '=?', value) : this; }
  get sql() { return this.predicates.length ? ' WHERE ' + this.predicates.join(' AND ') : ''; }
}

const metric = (key: string, value: number | null): Metric => ({ key, value });
const series = (sqlDate: string) => "DATE_FORMAT(DATE_ADD(" + sqlDate + ", INTERVAL 7 HOUR),'%Y-%m-%d')";
const ahead = (range: Range) => utc(shiftDay(range.today, 7) + 'T00:00');
const stringMoney = (value: string, currency: string) => currency === 'VND' ? value.split('.')[0] : value;

async function count(db: PoolConnection, from: string, where: Where, field = '*') {
  const [row] = await select<{ n: number }>(db, 'SELECT COUNT(' + field + ') AS n FROM ' + from + where.sql, where.args);
  return Number(row.n);
}

async function chart(db: PoolConnection, key: string, from: string, where: Where, grouping: string, field = '*'): Promise<Chart> {
  const rows = await select<{ label: string; value: number }>(db,
    'SELECT ' + grouping + ' AS label, COUNT(' + field + ') AS value FROM ' + from + where.sql +
    ' GROUP BY label ORDER BY label', where.args);
  return { key, rows: rows.map(row => ({ label: row.label, value: Number(row.value) })) };
}

async function queue(db: PoolConnection, key: string, from: string, where: Where, columns: string, order: string): Promise<Queue> {
  return { key, rows: await select<Queue['rows'][number]>(db,
    'SELECT ' + columns + ' FROM ' + from + where.sql + ' ORDER BY ' + order + ' LIMIT 8', where.args) };
}

async function admissions(db: PoolConnection, actor: Actor, query: ReportQuery, range: Range): Promise<Result> {
  const owner = actor.role === 'admissions' ? actor.id : undefined;
  const scoped = () => new Where().match('l.owner_id', owner).match('l.program_id', query.program_id).match('l.status', query.lead_status);
  const cohort = () => scoped().add('l.created_at>=? AND l.created_at<?', range.start, range.asOfEnd);
  const funnel = await chart(db, 'lead_funnel', 'leads l', cohort(), 'l.status');
  const leads = funnel.rows.reduce((total, row) => total + row.value, 0);
  const converted = await count(db, 'leads l JOIN enrollments e ON e.lead_id=l.id', cohort().add(
    "EXISTS (SELECT 1 FROM lead_events ev WHERE ev.lead_id=l.id AND ev.to_status='ENROLLED' AND ev.created_at<?)", range.asOfEnd));
  const trialScope = () => scoped().match('t.status', query.trial_status);
  const trials = 'trials t JOIN leads l ON l.id=t.lead_id';
  const outcomes = await chart(db, 'trial_outcomes', trials,
    trialScope().add('t.starts_at>=? AND t.starts_at<?', range.start, range.end), 't.status');
  const completed = outcomes.rows.find(row => row.label === 'completed')?.value ?? 0;
  const absent = outcomes.rows.find(row => row.label === 'absent')?.value ?? 0;
  const follow = () => scoped().add("l.status NOT IN ('ENROLLED','LOST') AND l.next_follow_up_at IS NOT NULL");
  const coming = () => trialScope().add("t.status='scheduled' AND t.starts_at>=? AND t.starts_at<?", range.now, ahead(range));
  return { key: 'admissions', metrics: [metric('new_leads', leads), metric('converted', converted), metric('conversion_rate', ratio(converted, leads)),
    metric('trial_attendance_rate', ratio(completed, completed + absent)),
    metric('pending_followups', await count(db, 'leads l', follow())), metric('upcoming_trials', await count(db, trials, coming()))],
    charts: [funnel, outcomes, await chart(db, 'lead_trend', 'leads l', cohort(), series('l.created_at'))],
    queues: [await queue(db, 'followups', 'leads l', follow(), 'l.id,l.reference AS label,l.next_follow_up_at AS at,l.status AS state', 'l.next_follow_up_at,l.id'),
      await queue(db, 'trials', trials, coming(), 't.id,l.reference AS label,t.starts_at AS at,t.status AS state', 't.starts_at,t.id')] };
}

async function academics(db: PoolConnection, actor: Actor, query: ReportQuery, range: Range): Promise<Result> {
  const teacher = actor.role === 'teacher';
  const sessionScope = () => {
    const where = new Where().match('c.program_id', query.program_id).match('c.state', query.class_state);
    if (teacher) where.add("s.teacher_user_id=? AND EXISTS (SELECT 1 FROM teachers t WHERE t.id=s.teacher_id AND t.state='active')", actor.id);
    return where;
  };
  const upcoming = () => sessionScope().add("s.state='scheduled' AND s.starts_at>=? AND s.starts_at<?", range.now, ahead(range));
  const sessions = 'class_sessions s JOIN classes c ON c.id=s.class_id';
  const metrics = [metric('upcoming_sessions', await count(db, sessions, upcoming()))];
  const charts: Chart[] = [];
  const queues = [await queue(db, 'sessions', sessions, upcoming(), 's.id,c.name AS label,s.starts_at AS at,s.state', 's.starts_at,s.id')];
  if (teacher) {
    const trialScope = () => new Where().match('l.program_id', query.program_id)
      .add("t.teacher_id=? AND t.status='scheduled' AND t.starts_at>=? AND t.starts_at<?", actor.id, range.now, ahead(range));
    const trials = 'trials t JOIN leads l ON l.id=t.lead_id';
    metrics.push(metric('upcoming_trials', await count(db, trials, trialScope())));
    queues.push(await queue(db, 'trials', trials, trialScope(), "t.id,'trial' AS label,t.starts_at AS at,t.status AS state", 't.starts_at,t.id'));
  } else {
    const activeClasses = new Where().add("c.state='active'").match('c.program_id', query.program_id).match('c.state', query.class_state);
    metrics.push(metric('active_classes', await count(db, 'classes c', activeClasses)));
    const activeStudents = new Where().add("st.state='active' AND e.start_on<=? AND (e.end_on IS NULL OR e.end_on>?)", range.today, range.today)
      .match('e.program_id', query.program_id);
    metrics.push(metric('active_students', await count(db, 'students st JOIN enrollments e ON e.student_id=st.id', activeStudents, 'DISTINCT st.id')));
    charts.push(await chart(db, 'class_trend', sessions,
      sessionScope().add("s.state<>'cancelled' AND s.starts_at>=? AND s.starts_at<?", range.start, range.end), series('s.starts_at'), 'DISTINCT s.class_id'));
    charts.push(await chart(db, 'student_trend', 'enrollments e', new Where().match('e.program_id', query.program_id)
      .add('e.start_on>=? AND e.start_on<=?', range.from, range.to), "DATE_FORMAT(e.start_on,'%Y-%m-%d')", 'DISTINCT e.student_id'));
  }
  return { key: teacher ? 'teacher' : 'academics', metrics, charts, queues };
}

async function finance(db: PoolConnection, query: ReportQuery, range: Range): Promise<Result> {
  // Receipts can span programs or still be unapplied; do not misattribute collected tuition to a program.
  const invoices = new Where().add('i.issued_at<?', range.asOfEnd).match('i.currency', query.currency);
  const receipts = new Where().add('p.confirmed_at<?', range.asOfEnd).match('p.currency', query.currency);
  const asOf = range.to < range.today ? range.to : range.today;
  const receiptRows = await select<{ currency: string; collected: string; allocated: string; unapplied: string }>(db,
    'WITH applied AS (SELECT payment_id,SUM(amount) AS amount FROM payment_allocations WHERE created_at<? GROUP BY payment_id) ' +
    'SELECT p.currency,SUM(CASE WHEN p.confirmed_at>=? THEN p.amount ELSE 0 END) AS collected,' +
    'SUM(COALESCE(a.amount,0)) AS allocated,SUM(p.amount-COALESCE(a.amount,0)) AS unapplied ' +
    'FROM payments p LEFT JOIN applied a ON a.payment_id=p.id' + receipts.sql + ' GROUP BY p.currency',
    [range.asOfEnd, range.start, ...receipts.args]);
  const invoiceRows = await select<{ currency: string; outstanding: string; overdue: number }>(db,
    'WITH applied AS (SELECT a.invoice_id,SUM(a.amount) AS amount FROM payment_allocations a JOIN payments p ON p.id=a.payment_id ' +
    'WHERE a.created_at<? AND p.confirmed_at<? GROUP BY a.invoice_id) ' +
    'SELECT i.currency,SUM(i.total-COALESCE(a.amount,0)) AS outstanding,' +
    'SUM(i.due_on<? AND i.total>COALESCE(a.amount,0)) AS overdue FROM invoices i LEFT JOIN applied a ON a.invoice_id=i.id' +
    invoices.sql + ' GROUP BY i.currency', [range.asOfEnd, range.asOfEnd, asOf, ...invoices.args]);
  const by_currency = [...new Set([...receiptRows, ...invoiceRows].map(row => row.currency))].sort().map(currency => {
    const receipt = receiptRows.find(row => row.currency === currency);
    const invoice = invoiceRows.find(row => row.currency === currency);
    const format = (value?: string) => stringMoney(value ?? '0.00', currency);
    return { currency, collected: format(receipt?.collected), allocated: format(receipt?.allocated),
      unapplied: format(receipt?.unapplied), outstanding: format(invoice?.outstanding), overdue: Number(invoice?.overdue ?? 0) };
  });
  const overdue = new Where().add('i.issued_at<? AND i.due_on<? AND i.total>COALESCE(a.amount,0)', range.asOfEnd, asOf)
    .match('i.currency', query.currency);
  const overdueRows = await select<Queue['rows'][number]>(db,
    'WITH applied AS (SELECT a.invoice_id,SUM(a.amount) AS amount FROM payment_allocations a JOIN payments p ON p.id=a.payment_id ' +
    'WHERE a.created_at<? AND p.confirmed_at<? GROUP BY a.invoice_id) ' +
    "SELECT i.id,i.number AS label,DATE_FORMAT(i.due_on,'%Y-%m-%d') AS at,i.currency AS state FROM invoices i LEFT JOIN applied a ON a.invoice_id=i.id" +
    overdue.sql + ' ORDER BY i.due_on,i.id LIMIT 8', [range.asOfEnd, range.asOfEnd, ...overdue.args]);
  return { key: 'finance', metrics: [], charts: [], queues: [{ key: 'overdue', rows: overdueRows }], by_currency };
}

@ApiTags('Dashboard and reports')
@ApiCookieAuth()
@UseGuards(SessionGuard, PermissionGuard)
@Controller('api/v2')
export class ReportingController {
  constructor(private readonly db: Database) {}

  @Get('dashboard')
  @SetMetadata('permission', 'dashboard.read')
  dashboard(@Req() req: AuthenticatedRequest, @Query() query: ReportQuery) {
    const actor = req.session.actor;
    const sections = (sectionAccess[actor.role] ?? []).filter(key => key !== 'finance' || !query.program_id);
    if (!sections.length) throw new BadRequestException({ code: 'PROGRAM_FILTER_NOT_SUPPORTED' });
    return this.read(actor, sections, query);
  }

  @Get('reports')
  @SetMetadata('permission', 'report.read')
  report(@Req() req: AuthenticatedRequest, @Query() query: SectionQuery) {
    const actor = req.session.actor;
    if (!sectionAccess[actor.role]?.includes(query.section)) throw new ForbiddenException();
    if (query.section === 'finance' && query.program_id) throw new BadRequestException({ code: 'PROGRAM_FILTER_NOT_SUPPORTED' });
    return this.read(actor, [query.section], query);
  }

  private read(actor: Actor, keys: readonly Section[], query: ReportQuery) {
    const range = reportRange(query.from, query.to);
    return this.db.transaction(async db => {
      const sections: Result[] = [];
      for (const key of keys) {
        if (key === 'admissions') sections.push(await admissions(db, actor, query, range));
        else if (key === 'academics' || key === 'teacher') sections.push(await academics(db, actor, query, range));
        else if (key === 'finance') sections.push(await finance(db, query, range));
        else sections.push({ key, metrics: [
          metric('active_accounts', await count(db, 'users', new Where().match('status', 'active'))),
          metric('locked_accounts', await count(db, 'users', new Where().match('status', 'locked'))),
        ], charts: [], queues: [] });
      }
      return { from: range.from, to: range.to, timezone: 'Asia/Ho_Chi_Minh', cutoff: range.cutoff, sections };
    });
  }
}
