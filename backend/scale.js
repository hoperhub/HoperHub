import { hash, id, now, today, mapRows } from './db.js';
import { registerOperations } from './operations.js';

export function registerScale(store, api) {
  const { all, get, run } = store;
  const { route, audit, record, listing, reply, str, option, number, date, bad, found, denied, conflict,
    requireVersion, lessonTeacher, vnTime, finance } = api;

  function period(value) {
    const month = str(value, 'kỳ (YYYY-MM)', 7);
    date(month + '-01');
    return month;
  }

  const currency = value => number(value, 1, 1_000_000_000, 'số tiền VND');
  const editable = row => ['draft','returned'].includes(row.state);
  function checkOwner(row, user, version) {
    if (row.owner !== user.id) denied();
    requireVersion(row, version);
    if (!editable(row)) conflict('Chứng từ đang chờ duyệt hoặc đã được duyệt.');
  }

  const docSql = 'SELECT id,filename,media_type,checksum FROM scale_documents';
  route('POST', '/expense-documents', finance, async ({ user, body }) => {
    const filename = str(body.filename, 'tên tệp', 150);
    if (/[\/\\\x00-\x1f\x7f]/u.test(filename)) bad('Tên tệp không hợp lệ.');
    const type = option(body.media_type, ['application/pdf','image/png','image/jpeg'], 'định dạng chứng từ');
    const extensions = { 'application/pdf':/\.pdf$/i, 'image/png':/\.png$/i, 'image/jpeg':/\.jpe?g$/i };
    if (!extensions[type].test(filename)) bad('Đuôi tệp không khớp định dạng chứng từ.');
    const encoded = str(body.contents, 'nội dung chứng từ', 1_398_104);
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.length > 1_048_576 || bytes.toString('base64') !== encoded) bad('Chứng từ phải là tệp tối đa 1 MB.');
    const prefixes = { 'application/pdf': '255044462d', 'image/png': '89504e470d0a1a0a', 'image/jpeg': 'ffd8ff' };
    if (!bytes.subarray(0, 8).toString('hex').startsWith(prefixes[type])) bad('Định dạng tệp không khớp nội dung.');
    const checksum = hash(bytes);
    const existing = await get(docSql + ' WHERE owner=? AND checksum=?', user.id, checksum);
    if (existing) return existing;
    const target = id();
    await run('INSERT INTO scale_documents VALUES (?,?,?,?,?,?)', target, user.id, filename, type, bytes, checksum);
    await audit(user, 'expense-document.uploaded', target);
    return reply(await get(docSql + ' WHERE id=?', target), 201);
  }, { bodyLimit: 1_401_000 });

  route('GET', '/expense-documents/:id', finance, async ({ user, params: [target] }) => {
    const row = await record('scale_documents', target);
    if (row.owner !== user.id && !await get('SELECT 1 FROM expenses WHERE document_id=?', target)) denied();
    return { filename: row.filename, media_type: row.media_type, checksum: row.checksum, contents: Buffer.from(row.contents).toString('base64') };
  });

  async function expenseInput(body, user) {
    const incurred = date(body.incurred_on);
    if (incurred > today()) bad('Ngày phát sinh chưa đến.');
    const document = await record('scale_documents', str(body.document_id, 'chứng từ'));
    if (document.owner !== user.id) denied();
    return [str(body.title, 'tên khoản chi'), str(body.category, 'nhóm chi', 60), incurred, currency(body.amount), document.id];
  }

  const expenseSql = `SELECT e.*, d.filename, d.checksum, u.name AS owner_name
    FROM expenses e JOIN scale_documents d ON d.id=e.document_id JOIN users u ON u.id=e.owner`;
  route('GET', '/expenses', finance, async ({ url }) => {
    const month = period(url.searchParams.get('period') || today().slice(0, 7));
    return listing(await all(expenseSql + ' WHERE substr(e.incurred_on,1,7)=? ORDER BY e.incurred_on DESC,e.id', month), url,
      row => row.title + ' ' + row.category + ' ' + row.owner_name);
  });
  route('GET', '/expenses/:id', finance, async ({ params: [target] }) => ({
    ...found(await get(expenseSql + ' WHERE e.id=?', target)), decisions: await decisions('expense_id', target)
  }));
  route('POST', '/expenses', finance, async ({ user, body, req }) => {
    const input = await expenseInput(body, user);
    const target = await api.repeat('expense:' + user.id, req.headers['idempotency-key'], input, async () => {
      const expense = id();
      await run('INSERT INTO expenses(id,title,category,incurred_on,amount,document_id,owner) VALUES (?,?,?,?,?,?,?)', expense, ...input, user.id);
      await audit(user, 'expense.created', expense);
      return expense;
    });
    return reply({ id: target }, 201);
  });
  route('PATCH', '/expenses/:id', finance, async ({ user, body, params: [target] }) => {
    const row = await record('expenses', target);
    checkOwner(row, user, body.version);
    await run('UPDATE expenses SET title=?,category=?,incurred_on=?,amount=?,document_id=?,version=version+1 WHERE id=?',
      ...await expenseInput(body, user), target);
    await audit(user, 'expense.updated', target);
    return await record('expenses', target);
  });

  const rateSql = 'SELECT r.*,t.name AS teacher FROM teacher_rates r JOIN teachers t ON t.id=r.teacher_id';
  route('GET', '/teacher-rates', finance, async ({ url }) =>
    listing(await all(rateSql + ' ORDER BY r.starts DESC,t.name'), url, row => row.teacher));
  route('GET', '/payroll/teachers', finance, async ({ url }) =>
    listing(await all('SELECT id,name FROM teachers ORDER BY name'), url, row => row.name));
  route('POST', '/teacher-rates', ['ceo'], async ({ user, body }) => {
    const teacher = await record('teachers', str(body.teacher_id, 'giáo viên'));
    const starts = date(body.starts);
    const basis = option(body.basis, ['session','hour'], 'cách tính');
    const amount = currency(body.amount);
    const prev = await get('SELECT * FROM teacher_rates WHERE teacher_id=? AND starts=?', teacher.id, starts);
    if (prev) {
      if (prev.basis === basis && prev.amount === amount) return prev;
      conflict('Giáo viên đã có mức thù lao bắt đầu ngày này.');
    }
    const target = id();
    await run('INSERT INTO teacher_rates VALUES (?,?,?,?,?,?,?)', target, teacher.id, starts, basis, amount, user.id, now());
    await audit(user, 'teacher-rate.created', target);
    return reply(await record('teacher_rates', target), 201);
  });

  async function payrollCandidates(payroll) {
    const sessions = await all(`SELECT cs.*, c.name AS class_name FROM class_sessions cs JOIN classes c ON c.id=cs.class_id
      WHERE cs.status='completed' AND DATE_FORMAT(DATE_ADD(CAST(REPLACE(LEFT(cs.starts,19),'T',' ') AS DATETIME), INTERVAL 7 HOUR),'%Y-%m')=? AND cs.ends<=?
      ORDER BY cs.id`, payroll.period, now());
    return mapRows(sessions, async session => {
      const approved = await get(`SELECT p.period FROM payroll_lines pl JOIN payroll_periods p ON p.id=pl.period_id
        WHERE pl.session_id=? AND p.state='approved' AND p.id<>?`, session.id, payroll.id);
      if (approved) conflict('Buổi ' + session.id + ' đã được duyệt trong kỳ ' + approved.period + '.');
      const teacher = await lessonTeacher(session);
      const on = vnTime(session.starts).slice(0, 10);
      const rate = teacher && await get('SELECT * FROM teacher_rates WHERE teacher_id=? AND starts<=? ORDER BY starts DESC LIMIT 1', teacher.id, on);
      if (!rate) conflict('Thiếu mức thù lao có hiệu lực cho ' + (teacher?.name || 'giáo viên') + ' · ' + session.class_name + ' · ' + on + '.');
      const minutes = (Date.parse(session.ends) - Date.parse(session.starts)) / 60000;
      const amount = rate.basis === 'hour' ? Math.round(rate.amount * minutes / 60) : rate.amount;
      return { session_id: session.id, teacher_id: teacher.id, teacher_name: teacher.name, class_name: session.class_name,
        starts: session.starts, ends: session.ends, kind: [session.substitute && 'substitute', session.makeup_for && 'makeup'].filter(Boolean).join('+') || 'regular',
        rate_id: rate.id, basis: rate.basis, rate_amount: rate.amount, amount };
    });
  }

  const lineFields = 'session_id, teacher_id, teacher_name, class_name, starts, ends, kind, rate_id, basis, rate_amount, amount';
  const payrollLines = async target => await all('SELECT ' + lineFields + ' FROM payroll_lines WHERE period_id=? ORDER BY session_id', target);
  const activeAdjustment = 'FROM payroll_adjustments WHERE period_id=? AND session_id=? AND voided_at IS NULL';
  const adjustmentSum = async (target, session) => (await get('SELECT COALESCE(SUM(delta),0) AS total ' + activeAdjustment, target, session)).total;

  async function refreshPayroll(payroll) {
    const candidates = await payrollCandidates(payroll);
    const next = new Map(candidates.map(row => [row.session_id, row]));
    for (const previous of await payrollLines(payroll.id)) {
      const current = next.get(previous.session_id);
      const delta = await adjustmentSum(payroll.id, previous.session_id);
      const hasAdjustments = await get('SELECT 1 ' + activeAdjustment, payroll.id, previous.session_id);
      if (hasAdjustments && (!current || current.teacher_id !== previous.teacher_id || current.amount + delta < 0)) {
        conflict('Cần rà soát điều chỉnh trước khi tính lại buổi ' + previous.session_id + '.');
      }
      if (!current) await run('DELETE FROM payroll_lines WHERE period_id=? AND session_id=?', payroll.id, previous.session_id);
    }
    for (const row of candidates) {
      await run(`INSERT INTO payroll_lines(period_id,${lineFields}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) AS incoming
        ON DUPLICATE KEY UPDATE teacher_id=incoming.teacher_id,teacher_name=incoming.teacher_name,
        class_name=incoming.class_name,starts=incoming.starts,ends=incoming.ends,kind=incoming.kind,rate_id=incoming.rate_id,
        basis=incoming.basis,rate_amount=incoming.rate_amount,amount=incoming.amount`, payroll.id, ...Object.values(row));
    }
  }

  async function payrollDetail(target) {
    const row = await record('payroll_periods', target);
    const adjustments = await all('SELECT * FROM payroll_adjustments WHERE period_id=? ORDER BY created_at,id', target);
    const lines = (await payrollLines(target)).map(line => ({
      ...line, total: line.amount + adjustments.filter(adj => adj.session_id === line.session_id && !adj.voided_at).reduce((sum, adj) => sum + adj.delta, 0)
    }));
    return { ...row, lines, adjustments, total: lines.reduce((sum, line) => sum + line.total, 0), decisions: await decisions('payroll_id', target) };
  }

  route('GET', '/payroll', finance, async ({ url }) =>
    listing(await all('SELECT * FROM payroll_periods ORDER BY period DESC'), url, row => row.period));
  route('GET', '/payroll/:id', finance, async ({ params: [target] }) => await payrollDetail(target));
  route('POST', '/payroll', finance, async ({ user, body }) => {
    const month = period(body.period);
    if (month > today().slice(0, 7)) bad('Kỳ lương chưa bắt đầu.');
    const existing = await get('SELECT id FROM payroll_periods WHERE period=?', month);
    if (existing) return existing;
    const target = id();
    await run('INSERT INTO payroll_periods(id,period,owner) VALUES (?,?,?)', target, month, user.id);
    await refreshPayroll(await record('payroll_periods', target));
    await audit(user, 'payroll.created', target);
    return reply({ id: target }, 201);
  });
  route('POST', '/payroll/:id/refresh', finance, async ({ user, body, params: [target] }) => {
    const row = await record('payroll_periods', target);
    checkOwner(row, user, body.version);
    await refreshPayroll(row);
    await run('UPDATE payroll_periods SET version=version+1 WHERE id=?', target);
    await audit(user, 'payroll.refreshed', target);
    return await payrollDetail(target);
  });
  route('POST', '/payroll/:id/adjustments', finance, async ({ user, body, params: [target] }) => {
    const row = await record('payroll_periods', target);
    checkOwner(row, user, body.version);
    const session = str(body.session_id, 'buổi dạy');
    const line = found(await get('SELECT amount FROM payroll_lines WHERE period_id=? AND session_id=?', target, session));
    const delta = number(body.delta, -1_000_000_000, 1_000_000_000, 'số tiền điều chỉnh');
    if (!delta || line.amount + await adjustmentSum(target, session) + delta < 0) bad('Điều chỉnh phải khác 0 và tổng tiền buổi dạy phải từ 0 trở lên.');
    const reason = str(body.reason, 'lý do điều chỉnh', 500);
    await run('INSERT INTO payroll_adjustments(id,period_id,session_id,delta,reason,actor,created_at) VALUES (?,?,?,?,?,?,?)',
      id(), target, session, delta, reason, user.id, now());
    await run('UPDATE payroll_periods SET version=version+1 WHERE id=?', target);
    await audit(user, 'payroll.adjusted', target + '/' + session);
    return await payrollDetail(target);
  });
  route('POST', '/payroll/:id/void-adjustment', finance, async ({ user, body, params: [target] }) => {
    const row = await record('payroll_periods', target);
    checkOwner(row, user, body.version);
    const adjustment = found(await get('SELECT * FROM payroll_adjustments WHERE id=? AND period_id=?',
      str(body.adjustment_id, 'điều chỉnh'), target));
    if (adjustment.voided_at) return await payrollDetail(target);
    const line = found(await get('SELECT amount FROM payroll_lines WHERE period_id=? AND session_id=?', target, adjustment.session_id));
    if (line.amount + await adjustmentSum(target, adjustment.session_id) - adjustment.delta < 0) bad('Thao tác khiến tổng tiền buổi dạy âm.');
    await run('UPDATE payroll_adjustments SET voided_at=?,voided_by=?,void_reason=? WHERE id=?',
      now(), user.id, str(body.reason, 'lý do hủy điều chỉnh', 500), adjustment.id);
    await run('UPDATE payroll_periods SET version=version+1 WHERE id=?', target);
    await audit(user, 'payroll.adjustment-voided', adjustment.id);
    return await payrollDetail(target);
  });

  async function decisions(column, target) {
    return await all(`SELECT d.action,d.actor,d.approver,d.reason,d.at,d.version,u.name AS actor_name
      FROM approval_decisions d JOIN users u ON u.id=d.actor WHERE d.${column}=? ORDER BY d.id DESC`, target);
  }

  const approvalInputs = {
    expense: { table: 'expenses', column: 'expense_id' },
    payroll: { table: 'payroll_periods', column: 'payroll_id' }
  };
  route('GET', '/approvals/reviewers', finance, async ({ user }) => ({
    items: await all("SELECT id,name FROM users WHERE state='active' AND role IN ('ceo','finance') AND id<>? ORDER BY name", user.id)
  }));
  route('GET', '/approvals', finance, async ({ user, url }) => {
    const rows = await all(`SELECT id,title,state,owner,approver,version,'expense' AS kind FROM expenses
      WHERE state='submitted' AND (owner=? OR approver=?)
      UNION ALL SELECT id,period AS title,state,owner,approver,version,'payroll' FROM payroll_periods
      WHERE state='submitted' AND (owner=? OR approver=?) ORDER BY title,id`, user.id, user.id, user.id, user.id);
    return listing(rows, url, row => row.title);
  });
  route('POST', '/approvals/:id', finance, async ({ user, body, params: [target] }) => {
    const kind = option(body.kind, Object.keys(approvalInputs), 'loại hồ sơ');
    const action = option(body.action, ['submit','approve','return'], 'quyết định');
    const { table, column } = approvalInputs[kind];
    const row = await record(table, target);
    requireVersion(row, body.version);
    let approver = row.approver;
    if (action === 'submit') {
      if (row.owner !== user.id) denied();
      if (!editable(row) && row.state !== 'submitted') conflict('Hồ sơ đã được duyệt.');
      approver = str(body.approver, 'người duyệt');
      if (approver === user.id || !await get("SELECT 1 FROM users WHERE id=? AND state='active' AND role IN ('ceo','finance')", approver)) {
        bad('Chọn người duyệt đang hoạt động và khác người lập.');
      }
    } else {
      if (row.approver !== user.id || row.owner === user.id) denied();
      if (row.state !== 'submitted') conflict('Hồ sơ chưa ở trạng thái chờ duyệt.');
    }
    const reason = str(body.reason, 'lý do', 500, action === 'submit' && row.state !== 'submitted');
    if (kind === 'payroll' && action !== 'return' && (action === 'approve' || row.state !== 'submitted')) {
      const lines = await payrollLines(target);
      if (!lines.length) conflict('Kỳ lương chưa có buổi đủ điều kiện.');
      if (action === 'approve' && row.period >= today().slice(0, 7)) conflict('Chỉ duyệt kỳ lương sau ngày cuối tháng.');
      if (JSON.stringify(lines) !== JSON.stringify(await payrollCandidates(row))) conflict('Nguồn buổi dạy hoặc thù lao đã thay đổi. Hãy tính lại.');
    }
    const state = { submit: 'submitted', approve: 'approved', return: 'returned' }[action];
    await run(`UPDATE ${table} SET approver=?,state=?,version=version+1 WHERE id=?`, approver, state, target);
    await run(`INSERT INTO approval_decisions(${column},action,actor,approver,reason,at,version) VALUES (?,?,?,?,?,?,?)`,
      target, action, user.id, approver, reason, now(), row.version + 1);
    await audit(user, kind + '.' + action, target);
    return await record(table, target);
  });

  route('GET', '/finance-periods', finance, async ({ url }) => {
    const month = period(url.searchParams.get('period') || today().slice(0, 7));
    const groups = await all(`SELECT category,SUM(amount) AS amount,COUNT(*) AS count FROM expenses
      WHERE substr(incurred_on,1,7)=? AND state='approved' GROUP BY category ORDER BY category`, month);
    const payroll = await get("SELECT id FROM payroll_periods WHERE period=? AND state='approved'", month);
    return {
      period: month, groups, expenses: groups.reduce((sum, row) => sum + row.amount, 0),
      payroll: payroll ? (await payrollDetail(payroll.id)).total : 0, payroll_id: payroll?.id || null,
      collected: (await get('SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE substr(received_on,1,7)=?', month)).total
    };
  });

  return registerOperations(store, api);
}
