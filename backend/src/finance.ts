import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, Get, Headers, HttpCode, Injectable,
  NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, SetMetadata, UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { Actor } from './auth.service';
import { localDay } from './academic-time';
import { checkMutation, lockSession, PermissionGuard, SessionGuard, type AuthenticatedRequest } from './controllers';
import { Database } from './database';
import { Allocate, ClosePlan, Discount, EmptyBody, FinanceQuery, InvoiceInput, InvoiceQuery, LookupQuery,
  PaymentQuery, PlanInput, PlanQuery, RecordPayment } from './finance-dto';
import { balanceState, decimalMinor, money, positive } from './finance-money';

type Db = PoolConnection;
type Value = string | number | Buffer | null;
const bad = (code: string) => new BadRequestException({ code });
const conflict = (code: string) => new ConflictException({ code });
const uuid = new ParseUUIDPipe({ version: '4' });
const grant = (permission: string) => SetMetadata('permission', permission);
const keyHeader = () => ApiHeader({ name: 'Idempotency-Key', required: true });

const planSelect = "p.id,p.program_id,pr.name_vi AS program_name,p.currency,p.amount,DATE_FORMAT(p.valid_from,'%Y-%m-%d') AS valid_from,DATE_FORMAT(p.valid_to,'%Y-%m-%d') AS valid_to";
const invoiceSelect = "i.id,i.enrollment_id,s.name AS student_name,i.period,DATE_FORMAT(i.due_on,'%Y-%m-%d') AS due_on,i.currency,i.total,i.number,i.issued_at,i.created_at," +
  '(SELECT COALESCE(SUM(a.amount),0.00) FROM payment_allocations a JOIN payments r ON r.id=a.payment_id AND r.confirmed_at IS NOT NULL WHERE a.invoice_id=i.id) AS allocated';
const invoiceFrom = 'invoices i JOIN enrollments e ON e.id=i.enrollment_id JOIN students s ON s.id=e.student_id';
const paymentSelect = "p.id,p.payer_guardian_id,p.payer_name,p.currency,p.amount,p.method,p.reference,DATE_FORMAT(p.received_on,'%Y-%m-%d') AS received_on," +
  'p.created_at,p.created_by,p.confirmed_at,p.confirmed_by,(SELECT COALESCE(SUM(a.amount),0.00) FROM payment_allocations a WHERE a.payment_id=p.id) AS allocated';

async function rows(db: Db, sql: string, args: Value[] = []) {
  const [items] = await db.execute<RowDataPacket[]>(sql, args);
  return items;
}
async function one(db: Db, sql: string, args: Value[] = []) {
  return (await rows(db, sql, args))[0];
}
async function found(db: Db, sql: string, args: Value[] = []) {
  const row = await one(db, sql, args);
  if (!row) throw new NotFoundException();
  return row;
}

class Filter {
  private clauses: string[] = [];
  readonly args: Value[] = [];
  add(sql: string, ...values: Value[]) {
    this.clauses.push(sql);
    this.args.push(...values);
  }
  equal(column: string, value?: string) {
    if (value !== undefined) this.add(column + '=?', value);
  }
  get where() { return this.clauses.length ? ' WHERE ' + this.clauses.join(' AND ') : ''; }
}

function invoiceDto(row: RowDataPacket) {
  const total = decimalMinor(row.total);
  const allocated = decimalMinor(row.allocated);
  return { ...row, currency: String(row.currency), total: money(total, row.currency), allocated: money(allocated, row.currency),
    outstanding: money(total - allocated, row.currency), state: row.issued_at ? 'issued' : 'draft',
    balance_state: row.issued_at ? balanceState(total, allocated, row.due_on, localDay()) : null };
}
function paymentDto(row: RowDataPacket) {
  const amount = decimalMinor(row.amount);
  const allocated = row.confirmed_at ? decimalMinor(row.allocated) : 0n;
  return { ...row, currency: String(row.currency), amount: money(amount, row.currency), state: row.confirmed_at ? 'confirmed' : 'recorded',
    allocated: money(allocated, row.currency), collected: money(row.confirmed_at ? amount : 0n, row.currency),
    unapplied: money(row.confirmed_at ? amount - allocated : 0n, row.currency) };
}
const formatRow = (row: RowDataPacket) => ({ ...row, amount: money(decimalMinor(row.amount), row.currency) });
const isDuplicate = (error: unknown) => error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY';

@Injectable()
export class FinanceService {
  constructor(private readonly db: Database) {}

  private write<T>(req: AuthenticatedRequest, work: (db: Db, actor: Actor) => Promise<T>) {
    checkMutation(req);
    return this.db.transaction(async db => {
      // A single database row serializes finance writers at pilot scale, across all API instances.
      await found(db, 'SELECT id FROM finance_lock WHERE id=1 FOR UPDATE');
      const actor = await lockSession(db, req);
      return work(db, actor);
    }, true);
  }

  private async keyed<T>(db: Db, actor: Actor, operation: string, key: string | undefined, payload: object, work: () => Promise<T>) {
    if (!key || !/^[A-Za-z0-9_-]{16,120}$/.test(key)) throw bad('INVALID_IDEMPOTENCY_KEY');
    const hash = createHash('sha256').update(key).digest();
    const fingerprint = createHash('sha256').update(JSON.stringify(payload)).digest();
    const values = [actor.id, operation, hash];
    const prior = await one(db, 'SELECT fingerprint,result FROM finance_requests WHERE actor_id=? AND operation=? AND request_hash=?', values);
    if (prior) {
      if (!fingerprint.equals(prior.fingerprint)) throw conflict('IDEMPOTENCY_CONFLICT');
      return prior.result as T;
    }
    const result = await work();
    await db.execute('INSERT INTO finance_requests VALUES (?,?,?,?,?)', [...values, fingerprint, JSON.stringify(result)]);
    return result;
  }

  private event(db: Db, actor: Actor, type: string, id: string, action: string, details: object = {}) {
    return db.execute('INSERT INTO finance_events(target_type,target_id,actor_id,action,details,created_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',
      [type, id, actor.id, action, JSON.stringify(details)]);
  }
  private history(db: Db, type: string, id: string) {
    return rows(db, 'SELECT CAST(id AS CHAR) AS id,actor_id,action,details,created_at FROM finance_events WHERE target_type=? AND target_id=? ORDER BY id DESC', [type, id]);
  }

  private page(fields: string, table: string, filter: Filter, order: string, query: FinanceQuery,
    project: (row: RowDataPacket) => object = row => row) {
    return this.db.transaction(async db => {
      const { page = 1, limit = 25 } = query;
      const count = await one(db, 'SELECT COUNT(*) AS n FROM ' + table + filter.where, filter.args);
      const items = await rows(db, 'SELECT ' + fields + ' FROM ' + table + filter.where + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
        [...filter.args, limit, (page - 1) * limit]);
      return { items: items.map(project), total: Number(count.n), page, limit };
    });
  }

  options(kind: 'programs' | 'enrollments' | 'guardians' | 'invoices', query: LookupQuery) {
    const filter = new Filter();
    if (kind === 'invoices') {
      filter.add('i.issued_at IS NOT NULL');
      filter.equal('i.currency', query.currency);
      if (query.q) filter.add('(LOCATE(?,i.number) OR LOCATE(?,s.name))', query.q.trim(), query.q.trim());
      return this.page('i.id,CONCAT(i.number,\' · \',s.name) AS name', invoiceFrom, filter, 'i.created_at DESC,i.id', query);
    }
    if (kind === 'programs') {
      filter.add("state='active'");
      if (query.q) filter.add('LOCATE(?,name_vi)', query.q.trim());
      return this.page('id,name_vi AS name', 'programs', filter, 'name_vi,id', query);
    }
    if (kind === 'guardians') {
      filter.add("state='active'");
      if (query.q) filter.add('LOCATE(?,name)', query.q.trim());
      return this.page('id,name', 'guardians', filter, 'name,id', query);
    }
    if (query.q) filter.add('LOCATE(?,s.name)', query.q.trim());
    return this.page("e.id, CONCAT(s.name,' · ',p.name_vi) AS name", 'enrollments e JOIN students s ON s.id=e.student_id JOIN programs p ON p.id=e.program_id',
      filter, 's.name,e.id', query);
  }

  plans(query: PlanQuery) {
    const filter = new Filter();
    filter.equal('p.program_id', query.program_id);
    filter.equal('p.currency', query.currency);
    if (query.on) filter.add('p.valid_from<=? AND (p.valid_to IS NULL OR p.valid_to>?)', query.on, query.on);
    return this.page(planSelect, 'tuition_plans p JOIN programs pr ON pr.id=p.program_id', filter, 'p.valid_from DESC,p.id', query, formatRow);
  }
  private plan(db: Db, id: string) {
    return found(db, 'SELECT ' + planSelect + ' FROM tuition_plans p JOIN programs pr ON pr.id=p.program_id WHERE p.id=?', [id]);
  }
  planDetail(id: string) {
    return this.db.transaction(async db => ({ ...formatRow(await this.plan(db, id)), history: await this.history(db, 'plan', id) }));
  }

  createPlan(req: AuthenticatedRequest, dto: PlanInput) {
    return this.write(req, async (db, actor) => {
      const amount = money(positive(dto.amount, dto.currency), dto.currency);
      if (dto.valid_to && dto.valid_to <= dto.valid_from) throw bad('INVALID_PERIOD');
      await found(db, "SELECT id FROM programs WHERE id=? AND state='active' FOR SHARE", [dto.program_id]);
      if (await one(db, 'SELECT id FROM tuition_plans WHERE program_id=? AND currency=? AND (valid_to IS NULL OR valid_to>?)' +
        (dto.valid_to ? ' AND valid_from<?' : '') + ' LIMIT 1',
        [dto.program_id, dto.currency, dto.valid_from, ...(dto.valid_to ? [dto.valid_to] : [])])) throw conflict('PLAN_OVERLAP');
      const id = randomUUID();
      await db.execute('INSERT INTO tuition_plans VALUES (?,?,?,?,?,?)', [id, dto.program_id, dto.currency, amount, dto.valid_from, dto.valid_to ?? null]);
      await this.event(db, actor, 'plan', id, 'created', { amount, currency: dto.currency, valid_from: dto.valid_from, valid_to: dto.valid_to ?? null });
      return formatRow(await this.plan(db, id));
    });
  }

  closePlan(req: AuthenticatedRequest, id: string, dto: ClosePlan) {
    return this.write(req, async (db, actor) => {
      const plan = await this.plan(db, id);
      if (plan.valid_to === dto.valid_to) return formatRow(plan);
      if (dto.valid_to <= plan.valid_from || dto.valid_to <= localDay() ||
        (plan.valid_to && dto.valid_to > plan.valid_to)) throw conflict('INVALID_PLAN_END');
      await db.execute('UPDATE tuition_plans SET valid_to=? WHERE id=?', [dto.valid_to, id]);
      await this.event(db, actor, 'plan', id, 'closed', { before: plan.valid_to, after: dto.valid_to });
      return formatRow(await this.plan(db, id));
    });
  }

  invoices(query: InvoiceQuery) {
    const filter = new Filter();
    filter.equal('i.period', query.period);
    filter.equal('i.currency', query.currency);
    if (query.state) filter.add(query.state === 'issued' ? 'i.issued_at IS NOT NULL' : 'i.issued_at IS NULL');
    return this.page(invoiceSelect, invoiceFrom, filter, 'i.created_at DESC,i.id', query, invoiceDto);
  }

  private invoice(db: Db, id: string) {
    return found(db, 'SELECT ' + invoiceSelect + ' FROM ' + invoiceFrom + ' WHERE i.id=?', [id]);
  }
  invoiceDetail(id: string) {
    return this.db.transaction(async db => {
      const invoice = invoiceDto(await this.invoice(db, id));
      const items = await rows(db, 'SELECT id,tuition_plan_id,kind,description,amount,approved_by FROM invoice_items WHERE invoice_id=? ORDER BY kind DESC', [id]);
      const allocations = await rows(db, 'SELECT a.id,a.payment_id,a.batch_id,a.amount,a.created_at FROM payment_allocations a JOIN payments p ON p.id=a.payment_id AND p.confirmed_at IS NOT NULL WHERE a.invoice_id=? ORDER BY a.created_at,a.id', [id]);
      const format = (row: RowDataPacket) => ({ ...row, amount: row.amount.startsWith('-')
        ? money(-decimalMinor(row.amount.slice(1)), invoice.currency) : money(decimalMinor(row.amount), invoice.currency) });
      return { ...invoice, items: items.map(format), allocations: allocations.map(format), history: await this.history(db, 'invoice', id) };
    });
  }

  createInvoice(req: AuthenticatedRequest, dto: InvoiceInput, key?: string) {
    return this.write(req, (db, actor) => this.keyed(db, actor, 'invoice:create', key,
      { ...dto, enrollment_id: dto.enrollment_id.toLowerCase() }, async () => {
        const enrollment = await found(db, "SELECT program_id,DATE_FORMAT(start_on,'%Y-%m-%d') AS starts,DATE_FORMAT(end_on,'%Y-%m-%d') AS ends FROM enrollments WHERE id=? FOR SHARE", [dto.enrollment_id]);
        const periodStart = dto.period + '-01';
        const [year, month] = dto.period.split('-').map(Number);
        const nextMonth = month === 12 ? (year + 1) + '-01-01' : year + '-' + String(month + 1).padStart(2, '0') + '-01';
        if (enrollment.starts >= nextMonth || (enrollment.ends && enrollment.ends <= periodStart) || dto.due_on < periodStart) {
          throw bad('INVALID_BILLING_PERIOD');
        }
        if (await one(db, 'SELECT id FROM invoices WHERE enrollment_id=? AND period=?', [dto.enrollment_id, dto.period])) throw conflict('INVOICE_PERIOD_EXISTS');
        const plan = await one(db, 'SELECT id,amount FROM tuition_plans WHERE program_id=? AND currency=? AND valid_from<=? AND (valid_to IS NULL OR valid_to>?)',
          [enrollment.program_id, dto.currency, periodStart, periodStart]);
        if (!plan) throw conflict('PLAN_NOT_AVAILABLE');
        const id = randomUUID();
        await db.execute('INSERT INTO invoices(id,enrollment_id,period,due_on,currency,total,created_at) VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(3))',
          [id, dto.enrollment_id, dto.period, dto.due_on, dto.currency, plan.amount]);
        await db.execute("INSERT INTO invoice_items(id,invoice_id,tuition_plan_id,kind,description,amount) VALUES (?,?,?,'TUITION','Học phí',?)",
          [randomUUID(), id, plan.id, plan.amount]);
        await this.event(db, actor, 'invoice', id, 'drafted', { plan_id: plan.id, period: dto.period, amount: plan.amount, currency: dto.currency });
        return { id };
      }));
  }

  discount(req: AuthenticatedRequest, id: string, dto: Discount) {
    return this.write(req, async (db, actor) => {
      const invoice = await this.invoice(db, id);
      if (invoice.issued_at) throw conflict('INVOICE_ALREADY_ISSUED');
      const tuition = await found(db, "SELECT amount FROM invoice_items WHERE invoice_id=? AND kind='TUITION'", [id]);
      const previous = await one(db, "SELECT amount,description,approved_by FROM invoice_items WHERE invoice_id=? AND kind='DISCOUNT'", [id]);
      const base = decimalMinor(tuition.amount);
      const discount = positive(dto.amount, invoice.currency);
      if (discount > base) throw bad('DISCOUNT_LIMIT');
      const negative = money(-discount, invoice.currency);
      const reason = dto.reason.trim();
      const total = money(base - discount, invoice.currency);
      await db.execute("INSERT INTO invoice_items(id,invoice_id,kind,description,amount,approved_by) VALUES (?,?,'DISCOUNT',?,?,?) " +
        'ON DUPLICATE KEY UPDATE description=?,amount=?,approved_by=?',
        [randomUUID(), id, reason, negative, actor.id, reason, negative, actor.id]);
      await db.execute('UPDATE invoices SET total=? WHERE id=?', [total, id]);
      await this.event(db, actor, 'invoice', id, 'discount_approved', { before: previous ?? null, after: { amount: negative, reason }, total });
      return invoiceDto(await this.invoice(db, id));
    });
  }

  issue(req: AuthenticatedRequest, id: string, key?: string) {
    return this.write(req, (db, actor) => this.keyed(db, actor, 'invoice:issue:' + id, key, {}, async () => {
      const invoice = await this.invoice(db, id);
      if (invoice.issued_at) return { id };
      if (invoice.due_on < localDay()) throw conflict('DUE_DATE_PASSED');
      await db.execute('UPDATE invoices SET number=?,issued_at=UTC_TIMESTAMP(3) WHERE id=?', ['INV-' + id, id]);
      await this.event(db, actor, 'invoice', id, 'issued');
      return { id };
    }));
  }

  payments(query: PaymentQuery) {
    const filter = new Filter();
    filter.equal('p.currency', query.currency);
    filter.equal('p.method', query.method);
    if (query.state) filter.add(query.state === 'confirmed' ? 'p.confirmed_at IS NOT NULL' : 'p.confirmed_at IS NULL');
    if (query.from && query.to && query.from > query.to) throw bad('INVALID_PERIOD');
    if (query.from) filter.add('p.received_on>=?', query.from);
    if (query.to) filter.add('p.received_on<=?', query.to);
    return this.page(paymentSelect, 'payments p', filter, 'p.received_on DESC,p.created_at DESC,p.id', query, paymentDto);
  }

  private payment(db: Db, id: string) {
    return found(db, 'SELECT ' + paymentSelect + ' FROM payments p WHERE p.id=?', [id]);
  }
  paymentDetail(id: string) {
    return this.db.transaction(async db => {
      const payment = paymentDto(await this.payment(db, id));
      const allocations = await rows(db, 'SELECT a.id,a.invoice_id,i.number,a.batch_id,a.amount,a.created_at FROM payment_allocations a JOIN invoices i ON i.id=a.invoice_id WHERE a.payment_id=? ORDER BY a.created_at,a.id', [id]);
      return { ...payment, allocations: allocations.map(row => formatRow({ ...row, currency: payment.currency } as RowDataPacket)),
        history: await this.history(db, 'payment', id) };
    });
  }

  record(req: AuthenticatedRequest, dto: RecordPayment, key?: string) {
    const amount = money(positive(dto.amount, dto.currency), dto.currency);
    const guardian = dto.payer_guardian_id?.toLowerCase() ?? null;
    const payer = dto.payer_name?.trim() ?? null;
    const reference = dto.method === 'transfer' ? dto.reference?.trim().normalize('NFKC').toUpperCase() ?? null : dto.reference?.trim() ?? null;
    if (dto.received_on > localDay()) throw bad('FUTURE_RECEIPT_DATE');
    if ((dto.method === 'transfer' && !reference) || (reference && reference.length > 120)) throw bad('INVALID_REFERENCE');
    if (Boolean(guardian) === Boolean(payer)) throw bad('CHOOSE_PAYER');
    return this.write(req, (db, actor) => this.keyed(db, actor, 'payment:record', key,
      { amount, guardian, payer, reference, currency: dto.currency, method: dto.method, received_on: dto.received_on }, async () => {
        const name = guardian ? (await found(db, "SELECT name FROM guardians WHERE id=? AND state='active' FOR SHARE", [guardian])).name : payer;
        const id = randomUUID();
        try {
          await db.execute('INSERT INTO payments(id,payer_guardian_id,payer_name,amount,currency,method,reference,received_on,created_by,created_at) ' +
            'VALUES (?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))', [id, guardian, name, amount, dto.currency, dto.method, reference, dto.received_on, actor.id]);
        } catch (error) {
          if (isDuplicate(error)) throw conflict('PAYMENT_REFERENCE_EXISTS');
          throw error;
        }
        await this.event(db, actor, 'payment', id, 'recorded', { amount, currency: dto.currency, received_on: dto.received_on });
        return { id, state: 'recorded' };
      }));
  }

  confirm(req: AuthenticatedRequest, id: string, key?: string) {
    return this.write(req, (db, actor) => this.keyed(db, actor, 'payment:confirm:' + id, key, {}, async () => {
      const payment = await this.payment(db, id);
      if (payment.confirmed_at) return paymentDto(payment);
      await db.execute('UPDATE payments SET confirmed_at=UTC_TIMESTAMP(3),confirmed_by=? WHERE id=?', [actor.id, id]);
      await this.event(db, actor, 'payment', id, 'confirmed');
      return paymentDto(await this.payment(db, id));
    }));
  }

  allocate(req: AuthenticatedRequest, id: string, dto: Allocate, key?: string) {
    return this.write(req, async (db, actor) => {
      const payment = await this.payment(db, id);
      if (!payment.confirmed_at) throw conflict('PAYMENT_NOT_CONFIRMED');
      const items = dto.items.map(item => ({
        invoice_id: item.invoice_id.toLowerCase(), amount: money(positive(item.amount, payment.currency), payment.currency),
      })).sort((a, b) => a.invoice_id.localeCompare(b.invoice_id));
      if (new Set(items.map(item => item.invoice_id)).size !== items.length) throw bad('DUPLICATE_INVOICE');
      return this.keyed(db, actor, 'payment:allocate:' + id, key, { items }, async () => {
        const sum = items.reduce((total, item) => total + decimalMinor(item.amount), 0n);
        if (sum > decimalMinor(payment.amount) - decimalMinor(payment.allocated)) throw conflict('ALLOCATION_LIMIT');
        const batch_id = randomUUID();
        const allocations = [];
        const invoice_balances = [];
        for (const item of items) {
          const invoice = await this.invoice(db, item.invoice_id);
          if (!invoice.issued_at) throw conflict('INVOICE_NOT_ISSUED');
          if (invoice.currency !== payment.currency) throw conflict('CURRENCY_MISMATCH');
          const remaining = decimalMinor(invoice.total) - decimalMinor(invoice.allocated) - decimalMinor(item.amount);
          if (remaining < 0n) throw conflict('ALLOCATION_LIMIT');
          const allocationId = randomUUID();
          await db.execute('INSERT INTO payment_allocations VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(3))',
            [allocationId, id, item.invoice_id, batch_id, item.amount, actor.id]);
          await this.event(db, actor, 'invoice', item.invoice_id, 'payment_allocated', { batch_id, payment_id: id, amount: item.amount });
          allocations.push({ ...item, id: allocationId, payment_id: id, allocation_batch_id: batch_id });
          invoice_balances.push({ invoice_id: item.invoice_id, currency: invoice.currency, outstanding: money(remaining, invoice.currency) });
        }
        await this.event(db, actor, 'payment', id, 'allocated', { batch_id, items });
        return { batch_id, items: allocations, invoice_balances };
      });
    });
  }
}

@ApiTags('Manual Finance V2')
@ApiCookieAuth()
@UseGuards(SessionGuard, PermissionGuard)
@Controller('api/v2')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('finance/programs') @grant('tuition_plan.manage')
  programs(@Query() query: LookupQuery) { return this.finance.options('programs', query); }
  @Get('finance/enrollments') @grant('invoice.manage')
  enrollments(@Query() query: LookupQuery) { return this.finance.options('enrollments', query); }
  @Get('finance/guardians') @grant('payment.record')
  guardians(@Query() query: LookupQuery) { return this.finance.options('guardians', query); }
  @Get('finance/invoices') @grant('payment.allocate')
  invoiceOptions(@Query() query: LookupQuery) { return this.finance.options('invoices', query); }
  @Get('tuition-plans') @grant('tuition_plan.manage')
  plans(@Query() query: PlanQuery) { return this.finance.plans(query); }
  @Get('tuition-plans/:id') @grant('tuition_plan.manage')
  plan(@Param('id', uuid) id: string) { return this.finance.planDetail(id); }
  @Post('tuition-plans') @grant('tuition_plan.manage')
  createPlan(@Req() req: AuthenticatedRequest, @Body() dto: PlanInput) { return this.finance.createPlan(req, dto); }
  @Patch('tuition-plans/:id') @grant('tuition_plan.manage')
  closePlan(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: ClosePlan) { return this.finance.closePlan(req, id, dto); }
  @Get('invoices') @grant('invoice.read')
  invoices(@Query() query: InvoiceQuery) { return this.finance.invoices(query); }
  @Get('invoices/:id') @grant('invoice.read')
  invoice(@Param('id', uuid) id: string) { return this.finance.invoiceDetail(id); }
  @Post('invoices') @grant('invoice.manage') @keyHeader()
  createInvoice(@Req() req: AuthenticatedRequest, @Body() dto: InvoiceInput, @Headers('idempotency-key') key?: string) {
    return this.finance.createInvoice(req, dto, key);
  }
  @Put('invoices/:id/discount') @grant('invoice.discount.approve')
  approveDiscount(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: Discount) {
    return this.finance.discount(req, id, dto);
  }
  @Post('invoices/:id/issue') @grant('invoice.manage') @keyHeader() @HttpCode(200)
  issue(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() _dto: EmptyBody, @Headers('idempotency-key') key?: string) {
    return this.finance.issue(req, id, key);
  }
  @Get('payments') @grant('payment.read')
  payments(@Query() query: PaymentQuery) { return this.finance.payments(query); }
  @Get('payments/:id') @grant('payment.read')
  payment(@Param('id', uuid) id: string) { return this.finance.paymentDetail(id); }
  @Post('payments') @grant('payment.record') @keyHeader()
  record(@Req() req: AuthenticatedRequest, @Body() dto: RecordPayment, @Headers('idempotency-key') key?: string) {
    return this.finance.record(req, dto, key);
  }
  @Post('payments/:id/confirm') @grant('payment.confirm') @keyHeader() @HttpCode(200)
  confirm(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() _dto: EmptyBody, @Headers('idempotency-key') key?: string) {
    return this.finance.confirm(req, id, key);
  }
  @Post('payments/:id/allocations') @grant('payment.allocate') @keyHeader()
  allocate(@Req() req: AuthenticatedRequest, @Param('id', uuid) id: string, @Body() dto: Allocate, @Headers('idempotency-key') key?: string) {
    return this.finance.allocate(req, id, dto, key);
  }
}
