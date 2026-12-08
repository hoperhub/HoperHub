'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, json } from '../workspace/api';
import { Action, Field, Select } from '../workspace/forms';
import { RecordPicker } from '../people/record-picker';
import { PageContainer, Button, DataTable, EmptyState, ErrorState, FilterBar, ResultsRegion, PageHeader, Pagination, StatusBadge } from '../workspace/ui';
import { useListState } from '../workspace/list-state';
import { formatMoney } from './money';

export type FinanceArea = 'tuition-plans' | 'invoices' | 'payments';
const titles = { 'tuition-plans': 'Bảng học phí', invoices: 'Hóa đơn', payments: 'Khoản thu' };
const labels: { [id: string]: string } = {
  draft: 'Nháp', issued: 'Đã phát hành', recorded: 'Chưa xác nhận', confirmed: 'Đã xác nhận',
  UNPAID: 'Chưa thanh toán', PARTIALLY_PAID: 'Thanh toán một phần', PAID: 'Đã thanh toán', OVERDUE: 'Quá hạn',
  cash: 'Tiền mặt', transfer: 'Chuyển khoản', created: 'Tạo bảng phí', closed: 'Kết thúc bảng phí',
  drafted: 'Lập nháp', discount_approved: 'Duyệt giảm giá', allocated: 'Phân bổ', payment_allocated: 'Nhận phân bổ',
};
const errors: { [id: string]: string } = {
  ALLOCATION_LIMIT: 'Khoản phân bổ vượt số tiền còn lại của khoản thu hoặc hóa đơn.',
  CURRENCY_MISMATCH: 'Khoản thu và hóa đơn phải cùng loại tiền.',
  PLAN_OVERLAP: 'Đã có bảng phí cùng chương trình và loại tiền trong khoảng này.',
  PLAN_NOT_AVAILABLE: 'Không có bảng phí phù hợp tại ngày đầu kỳ.',
  INVOICE_PERIOD_EXISTS: 'Ghi danh này đã có hóa đơn trong kỳ.',
  PAYMENT_REFERENCE_EXISTS: 'Mã chuyển khoản đã được ghi nhận cho loại tiền này.',
  CHOOSE_PAYER: 'Chọn người giám hộ hoặc nhập tên người trả, không chọn cả hai.',
  INVALID_MONEY: 'Nhập số tiền dương: VND không có phần lẻ, USD tối đa hai chữ số lẻ.',
  INVALID_REFERENCE: 'Chuyển khoản cần mã tham chiếu hợp lệ.',
  INVALID_BILLING_PERIOD: 'Kiểm tra kỳ ghi danh và hạn thanh toán.',
  DUE_DATE_PASSED: 'Hạn thanh toán đã qua.',
  DUPLICATE_INVOICE: 'Mỗi hóa đơn chỉ xuất hiện một lần trong lô.',
  IDEMPOTENCY_CONFLICT: 'Yêu cầu trước đó dùng cùng mã nhưng có nội dung khác.',
};
const choices = (ids: string[]) => ids.map(id => ({ id, name: labels[id] ?? id }));
const currencies = choices(['VND', 'USD']);
const methods = choices(['cash', 'transfer']);
const val = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const localDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const money = (amount: string | undefined, currency: string) => amount === undefined ? '—' : formatMoney(amount, currency);
const formattedDate = (value: string) => new Date(value).toLocaleString('vi', { timeZone: 'Asia/Ho_Chi_Minh' });

type Allocation = { id: string; invoice_id?: string; payment_id?: string; number?: string; amount: string };
type Record = {
  id: string; currency: string; amount?: string; total?: string; allocated?: string; outstanding?: string;
  unapplied?: string; collected?: string; state?: string; balance_state?: string;
  program_name?: string; valid_from?: string; valid_to?: string; student_name?: string; period?: string;
  number?: string; due_on?: string; payer_name?: string; reference?: string; method?: string; received_on?: string;
  confirmed_at?: string; issued_at?: string; allocations?: Allocation[];
  items?: { id: string; description: string; amount: string; approved_by: string | null }[];
  history?: { id: string; action: string; actor_id: string; created_at: string }[];
};
type Page = { items: Record[]; page: number; total: number; limit: number };

function validateAmount(currency: string, amount: string, name = 'amount') {
  const pattern = currency === 'VND' ? /^\d{1,16}$/ : /^\d{1,16}(\.\d{1,2})?$/;
  if (!pattern.test(amount) || !/[1-9]/.test(amount)) {
    throw new ApiError(errors.INVALID_MONEY, 400, 'INVALID_MONEY', { [name]: errors.INVALID_MONEY });
  }
}

function AllocateForm({ record, submit }: { record: Record; submit: (items: { invoice_id: string; amount: string }[]) => Promise<void> }) {
  const [count, setCount] = useState(1);
  return <Action primary title="Phân bổ vào hóa đơn" submitLabel="Xác nhận phân bổ" submit={async form => {
    const items = Array.from({ length: count }, (_, index) => {
      const amount = val(form, 'amount-' + index);
      validateAmount(record.currency, amount, 'amount-' + index);
      return { invoice_id: val(form, 'invoice-' + index), amount };
    });
    if (new Set(items.map(item => item.invoice_id)).size !== items.length) throw new Error(errors.DUPLICATE_INVOICE);
    await submit(items);
    setCount(1);
  }}>
    <p>Phân bổ từ số dư {money(record.unapplied, record.currency)} của khoản thu {record.payer_name}.</p>
    {Array.from({ length: count }, (_, index) => <div className="crm-fields" key={index}>
      <RecordPicker kind="finance/invoices" currency={record.currency} label={'Hóa đơn ' + (index + 1)} name={'invoice-' + index} required />
      <Field label={'Số tiền ' + record.currency} name={'amount-' + index} maxLength={19} required />
    </div>)}
    <div className="crm-actions">
      <button type="button" disabled={count >= 100} onClick={() => setCount(value => value + 1)}>Thêm hóa đơn</button>
      <button type="button" disabled={count === 1} onClick={() => setCount(value => value - 1)}>Bỏ dòng cuối</button>
    </div>
  </Action>;
}

export function Finance({ area, id, canApprove }: { area: FinanceArea; id?: string; canApprove: boolean }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Page | Record>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const attempts = useRef(new Map<string, string>());
  const path = area + (id ? '/' + encodeURIComponent(id) : '');
  const url = '/hub/' + area;
  const { query, setQuery, clear } = useListState(url, !id, loading);
  const [filterSeed, setFilterSeed] = useState(() => new URLSearchParams(query));
  const [filterVersion, setFilterVersion] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    json<Page | Record>(path + (query ? '?' + query : ''), { signal: abort.signal }, 'v2')
      .then(data => { if (!abort.signal.aborted) { setLoaded(data); setError(''); } })
      .catch(error => { if (!abort.signal.aborted) { setLoaded(undefined); setError(error.message); } })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [path, query, revision]);

  function reload() { setLoading(true); setRevision(value => value + 1); }
  function setFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      const field = String(value).trim();
      if (field) params.set(key, field);
    }
    setFilterSeed(params);
    if (params.toString() !== query) { setLoading(true); setQuery(params.toString()); }
  }
  function go(page: number) {
    const params = new URLSearchParams(query);
    params.set('page', String(page));
    setLoading(true);
    setQuery(params.toString());
  }
  async function write(target: string, body: object, method = 'POST', keyed = false) {
    setNotice('');
    const { csrf_token } = await json<{ csrf_token: string }>('auth/csrf');
    const serialized = JSON.stringify(body);
    const fingerprint = target + ':' + serialized;
    if (keyed && !attempts.current.has(fingerprint)) attempts.current.set(fingerprint, crypto.randomUUID());
    try {
      const result = await json<Record>(target, { method, body: serialized, headers: {
        'Content-Type': 'application/json', 'X-CSRF-Token': csrf_token,
        ...(keyed && { 'Idempotency-Key': attempts.current.get(fingerprint)! }),
      } }, 'v2');
      attempts.current.delete(fingerprint);
      setNotice('Đã lưu thay đổi.');
      reload();
      return result;
    } catch (error) {
      if (error instanceof ApiError) {
        if (id && [403, 404, 409].includes(error.status)) reload();
        if (errors[error.code]) throw new ApiError(errors[error.code], error.status, error.code, error.fields);
      }
      throw error;
    }
  }
  function create() {
    return <Action primary title={area === 'tuition-plans' ? 'Tạo bảng phí' : area === 'invoices' ? 'Lập hóa đơn nháp' : 'Ghi nhận khoản thu'} submit={async form => {
      const currency = val(form, 'currency');
      const optional = (key: string) => val(form, key) || undefined;
      if (area !== 'invoices') validateAmount(currency, val(form, 'amount'));
      if (area === 'payments' && val(form, 'method') === 'transfer' && !optional('reference')) {
        throw new ApiError(errors.INVALID_REFERENCE, 400, 'INVALID_REFERENCE', { reference: errors.INVALID_REFERENCE });
      }
      const body = area === 'tuition-plans'
        ? { program_id: val(form, 'program'), amount: val(form, 'amount'), currency,
          valid_from: val(form, 'valid_from'), valid_to: optional('valid_to') }
        : area === 'invoices'
          ? { enrollment_id: val(form, 'enrollment'), period: val(form, 'period'), due_on: val(form, 'due_on'), currency }
          : { payer_guardian_id: optional('guardian'), payer_name: optional('payer'), amount: val(form, 'amount'), currency,
            received_on: val(form, 'received_on'), reference: optional('reference'), method: val(form, 'method') };
      const created = await write(area, body, 'POST', area !== 'tuition-plans');
      router.push(url + '/' + created.id);
    }}>
      {area === 'tuition-plans' && <>
        <RecordPicker kind="finance/programs" label="Chương trình" name="program" required />
        <div className="crm-fields"><Field label="Hiệu lực từ" name="valid_from" type="date" required />
          <Field label="Đến trước ngày (tùy chọn)" name="valid_to" type="date" /></div>
      </>}
      {area === 'invoices' && <>
        <RecordPicker kind="finance/enrollments" label="Ghi danh" name="enrollment" required />
        <div className="crm-fields"><Field label="Kỳ học phí" name="period" type="month" required />
          <Field label="Hạn thanh toán" name="due_on" type="date" required /></div>
      </>}
      {area === 'payments' && <>
        <RecordPicker kind="finance/guardians" label="Người giám hộ trả tiền (tùy chọn)" name="guardian" />
        <div className="crm-fields"><Field label="Hoặc tên người trả" name="payer" maxLength={160} />
          <Select label="Phương thức" name="method" items={methods} initial="cash" required />
          <Field label="Ngày nhận" name="received_on" type="date" max={localDay()} initial={localDay()} required />
          <Field label="Mã tham chiếu (bắt buộc nếu chuyển khoản)" name="reference" maxLength={120} /></div>
      </>}
      <div className="crm-fields">
        <Select label="Tiền tệ" name="currency" items={currencies} required empty="Chọn tiền tệ" />
        {area !== 'invoices' && <Field label="Số tiền" name="amount" maxLength={19} required />}
      </div>
    </Action>;
  }
  function title(record: Record) {
    return area === 'tuition-plans' ? record.program_name :
      area === 'invoices' ? record.number ?? record.student_name : record.payer_name;
  }
  function details(record: Record) {
    return <>
      <section><h2>Thông tin {titles[area].toLowerCase()}</h2>
        {area === 'tuition-plans' && <>
          <p>{money(record.amount, record.currency)} · {record.valid_from}{record.valid_to && ' đến trước ' + record.valid_to}</p>
          <Action title="Kết thúc bảng phí" submit={async form => { await write(path, { valid_to: val(form, 'valid_to') }, 'PATCH'); }}>
            <Field label="Ngày kết thúc (không bao gồm)" name="valid_to" type="date" initial={record.valid_to} required />
          </Action>
        </>}
        {area === 'invoices' && <>
          <dl><dt>Học viên</dt><dd>{record.student_name}</dd><dt>Kỳ · Hạn</dt><dd>{record.period} · {record.due_on}</dd>
            <dt>Trạng thái</dt><dd><StatusBadge value={record.balance_state ?? record.state ?? ''}>{labels[record.balance_state ?? record.state ?? '']}</StatusBadge></dd>
            <dt>Tổng hóa đơn</dt><dd>{money(record.total, record.currency)}</dd><dt>Đã phân bổ</dt><dd>{money(record.allocated, record.currency)}</dd>
            <dt>Còn phải thu</dt><dd>{money(record.outstanding, record.currency)}</dd></dl>
          {record.state === 'draft' && <>
            {canApprove && <Action title="Duyệt giảm giá" submit={async form => {
              validateAmount(record.currency, val(form, 'amount'));
              await write(path + '/discount', { amount: val(form, 'amount'), reason: val(form, 'reason') }, 'PUT');
            }}><Field label={'Mức giảm ' + record.currency} name="amount" required maxLength={19} />
              <Field label="Lý do duyệt" name="reason" required maxLength={240} /></Action>}
            <Action primary title="Phát hành hóa đơn" submitLabel="Xác nhận phát hành" submit={async () => { await write(path + '/issue', {}, 'POST', true); }}>
              <p>Phát hành hóa đơn kỳ {record.period} của {record.student_name}, tổng {money(record.total, record.currency)}.</p>
              <p>Các dòng học phí và giảm giá được chốt khi phát hành.</p>
            </Action>
          </>}
        </>}
        {area === 'payments' && <>
          <dl><dt>Số tiền ghi nhận</dt><dd>{money(record.amount, record.currency)}</dd><dt>Thực thu đã xác nhận</dt><dd>{money(record.collected, record.currency)}</dd>
            <dt>Đã phân bổ</dt><dd>{money(record.allocated, record.currency)}</dd><dt>Chưa phân bổ</dt><dd>{money(record.unapplied, record.currency)}</dd>
            <dt>Ngày nhận · Phương thức</dt><dd>{record.received_on} · {labels[record.method ?? '']}</dd>
            <dt>Mã tham chiếu</dt><dd>{record.reference ?? '—'}</dd><dt>Trạng thái</dt><dd>{labels[record.state ?? '']}</dd></dl>
          {record.state === 'recorded'
            ? <Action primary title="Xác nhận thực thu" submitLabel="Xác nhận khoản thu" submit={async () => { await write(path + '/confirm', {}, 'POST', true); }}>
              <p>Xác nhận đã nhận {money(record.amount, record.currency)} từ {record.payer_name}.</p></Action>
            : /[1-9]/.test(record.unapplied ?? '') && <AllocateForm record={record} submit={async items => {
              await write(path + '/allocations', { items }, 'POST', true);
            }} />}
        </>}
      </section>
      {record.items && <section><h2>Dòng hóa đơn</h2>
        <DataTable rows={record.items} label="Dòng hóa đơn" columns={[
          { label: 'Nội dung', render: item => <>{item.description}{item.approved_by && <small className="cell-meta">Đã duyệt giảm giá</small>}</> },
          { label: 'Số tiền', numeric: true, render: item => formatMoney(item.amount, record.currency) },
        ]} />
      </section>}
      {record.allocations && <section><h2>Phân bổ</h2>
        {record.allocations.length ? <DataTable rows={record.allocations} label="Phân bổ" columns={[
          { label: 'Chứng từ', render: item => <Link href={item.invoice_id ? '/hub/invoices/' + item.invoice_id : '/hub/payments/' + item.payment_id}>
            {item.number ?? (item.invoice_id ? 'Hóa đơn' : 'Khoản thu')}</Link> },
          { label: 'Số tiền', render: item => formatMoney(item.amount, record.currency), numeric: true },
        ]} /> : <EmptyState title="Chưa có phân bổ." />}
      </section>}
      <section><h2>Lịch sử</h2>
        {record.history?.length ? <ul className="crm-list">{record.history.map(item => <li className="crm-row" key={item.id}>
          <span>{labels[item.action] ?? item.action}</span><span>{formattedDate(item.created_at)}</span><small>{item.actor_id}</small>
        </li>)}</ul> : <p>Chưa có sự kiện.</p>}
      </section>
    </>;
  }

  const list = loaded && !id ? loaded as Page : undefined;
  const record = loaded && id ? loaded as Record : undefined;
  const status = record?.balance_state ?? record?.state;
  const filtered = [...new URLSearchParams(query).keys()].some(key => key !== 'page');
  function resetFilters() {
    setFilterVersion(previous => previous + 1); setFilterSeed(new URLSearchParams()); if (query) { setLoading(true); clear(); } }
  return <PageContainer className="crm">
    <PageHeader title={(record && title(record)) || titles[area]} description={record ? titles[area] : undefined}
      badge={status && <StatusBadge value={status}>{labels[status]}</StatusBadge>}
      actions={id && <Link href={url}>Quay lại danh sách</Link>} />
    <nav className="section-nav" aria-label="Tài chính">
      {Object.entries(titles).map(([key, label]) => <Link key={key} href={'/hub/' + key}
        aria-current={key === area ? 'page' : undefined}>{label}</Link>)}
    </nav>
    {!id && !error && <section>{create()}</section>}
    {!id && <section aria-label="Bộ lọc"><FilterBar key={filterVersion} onSubmit={setFilters}
      actions={<><Button type="submit">Lọc</Button><Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button></>}>
      <Select label="Tiền tệ" name="currency" items={currencies} initial={filterSeed.get('currency') ?? undefined} />
      {area === 'invoices' && <><Field label="Kỳ học phí" name="period" type="month" initial={filterSeed.get('period') ?? undefined} />
        <Select label="Phát hành" name="state" items={choices(['draft', 'issued'])} initial={filterSeed.get('state') ?? undefined} /></>}
      {area === 'payments' && <><Select label="Trạng thái" name="state" items={choices(['recorded', 'confirmed'])} initial={filterSeed.get('state') ?? undefined} />
        <Select label="Phương thức" name="method" items={methods} initial={filterSeed.get('method') ?? undefined} />
        <Field label="Nhận từ ngày" name="from" type="date" initial={filterSeed.get('from') ?? undefined} />
        <Field label="Đến ngày" name="to" type="date" initial={filterSeed.get('to') ?? undefined} /></>}
      {area === 'tuition-plans' && <Field label="Có hiệu lực vào ngày" name="on" type="date" initial={filterSeed.get('on') ?? undefined} />}
    </FilterBar></section>}
    {notice && <p role="status">{notice}</p>}
    <ResultsRegion className="crm" loading={loading} compact={!!loaded}>
      {error && <ErrorState message={error} retry={reload} action={id && <Link href={url}>Về danh sách</Link>} />}
      {list && <section>
        {list.items.length ? <DataTable label={titles[area]} rows={list.items} columns={[
          { label: area === 'tuition-plans' ? 'Chương trình' : area === 'invoices' ? 'Hóa đơn / Học viên' : 'Người trả',
            render: row => <Link href={url + '/' + row.id}>{title(row) ?? titles[area]}</Link> },
          { label: 'Số tiền', render: row => money(row.amount ?? row.total, row.currency), numeric: true },
          { label: area === 'invoices' ? 'Kỳ' : area === 'payments' ? 'Ngày nhận' : 'Có hiệu lực từ',
            render: row => row.period ?? row.received_on ?? row.valid_from ?? '—' },
          { label: 'Trạng thái', render: row => {
            const state = row.balance_state ?? row.state ?? '';
            return state ? <StatusBadge value={state}>{labels[state] ?? state}</StatusBadge> : row.valid_to ? 'Đến trước ' + row.valid_to : 'Chưa đặt ngày kết thúc';
          } },
        ]} /> : <EmptyState title={filtered ? 'Không tìm thấy kết quả.' : 'Chưa có bản ghi.'}
          action={filtered && <Button variant="secondary" onClick={resetFilters}>Xóa bộ lọc</Button>} />}
        <Pagination {...list} busy={loading} onPage={go} />
      </section>}
      {record && details(record)}
    </ResultsRegion>
  </PageContainer>;
}
