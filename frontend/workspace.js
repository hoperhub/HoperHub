import { createGrowthPages } from './growth.js';
import { createScalePages } from './scale.js';
import { api, homeFor, uniq } from './client-api.js';
import { nav, roles } from './workspace-navigation.js';

export function mountWorkspace(app, { user, config, path, search }) {
  const query = new URLSearchParams(search);
  let disposed = false;
  const labels = {
    new: 'Mới', consulting: 'Đang tư vấn', trial_scheduled: 'Đã đặt lịch thử',
    trial_done: 'Đã học thử', enrolled: 'Đã ghi danh', closed: 'Đã đóng',
    scheduled: 'Chờ thực hiện', completed: 'Hoàn tất', cancelled: 'Đã hủy',
    absent: 'Vắng', present: 'Có mặt', late: 'Đi muộn', excused: 'Vắng có phép',
    active: 'Hoạt động', invited: 'Đã mời', locked: 'Đã khóa',
    issued: 'Đã phát hành', draft: 'Bản nháp', partial: 'Đóng một phần', paid: 'Đã thanh toán',
    cash: 'Tiền mặt', transfer: 'Chuyển khoản', assigned: 'Phân công', consultation: 'Tư vấn',
    'trial.scheduled': 'Đặt lịch thử', 'trial.rescheduled': 'Đổi lịch thử', 'trial.completed': 'Kết quả học thử',
    'trial.cancelled': 'Hủy lịch thử', 'trial.absent': 'Vắng học thử',
    reschedule: 'Đổi giờ', substitute: 'Dạy thay', cancel: 'Hủy buổi',
    submitted: 'Chờ duyệt', approved: 'Đã duyệt', published: 'Đã công bố',
    returned: 'Đã trả lại', queued: 'Đang chờ', sent: 'Đã gửi', failed: 'Lỗi',
    synced: 'Đã đồng bộ', pending: 'Đang chờ', superseded: 'Đã có phiên bản khác'
  };
  const formatMoney = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
  const formatTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  const hm = value => value ? String(value).replace('T', ' ').slice(0, 16) : '—';
  const timestamp = value => value ? formatTime.format(new Date(value)) : '—';
  const money = value => formatMoney.format(value);
  const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const href = (url, label) => `<a href="${escape(url)}">${escape(label)}</a>`;
  const badge = value => `<span class="badge" data-status="${escape(value)}">${escape(labels[value] || value)}</span>`;
  const primary = (url, label) => `<a class="button" href="${escape(url)}">${escape(label)}</a>`;
  function form(fields, button, action, className = '') {
    return `<form data-action="${action}" class="${className}">${fields}<button class="button" type="submit">${escape(button)}</button><p class="feedback" role="status"></p></form>`;
  }

  function field(name, label, { type = 'text', value = '', required = true, choices, min, max, maxlength = 120, autocomplete } = {}) {
    let input;
    if (choices) {
      input = `<select name="${name}" ${required ? 'required' : ''}>${choices.map(([id, title]) =>
        `<option value="${escape(id)}" ${id === value ? 'selected' : ''}>${escape(title)}</option>`).join('')}</select>`;
    } else if (type === 'textarea') {
      input = `<textarea name="${name}" maxlength="${maxlength}" ${required ? 'required' : ''}>${escape(value)}</textarea>`;
    } else {
      input = `<input name="${name}" type="${type}" value="${escape(value)}" maxlength="${maxlength}"
        ${required ? 'required' : ''} ${min == null ? '' : 'min="' + min + '"'} ${max == null ? '' : 'max="' + max + '"'}
        ${autocomplete ? 'autocomplete="' + autocomplete + '"' : ''}>`;
    }
    return `<label>${escape(label)}${input}</label>`;
  }
  const hidden = (name, value) => `<input type="hidden" name="${name}" value="${escape(value)}">`;
  const selection = (items, label = 'name') => items.map(row => [row.id, row[label]]);
  const placeholder = (items, message = 'Chọn…') => [['', message], ...items];
  const programField = () => field('program', 'Chương trình quan tâm', { choices: placeholder(config.programs.map(value => [value, value])) });
  const note = (name, label, value = '', maxlength = 1000, required = true) =>
    field(name, label, { type: 'textarea', value, maxlength, required });
  const dateField = (name, label, value = today()) => field(name, label, { type: 'date', value });
  const times = row => `<div class="form-grid">${field('starts', 'Bắt đầu', { type: 'datetime-local', value: row?.starts })}
    ${field('ends', 'Kết thúc', { type: 'datetime-local', value: row?.ends })}</div>`;

  function panel(title, content) {
    return `<section class="panel"><h2>${escape(title)}</h2>${content}</section>`;
  }
  function details(title, content, open = false) {
    return `<details class="panel" ${open ? 'open' : ''}><summary>${escape(title)}</summary><div class="details-body">${content}</div></details>`;
  }
  function facts(rows) {
    return `<dl class="facts">${rows.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value || '—')}</dd></div>`).join('')}</dl>`;
  }
  function compact(rows, render, empty = 'Chưa có dữ liệu.') {
    return rows.length ? `<ul class="records">${rows.map(row => `<li>${render(row)}</li>`).join('')}</ul>` : `<p class="muted">${escape(empty)}</p>`;
  }
  function row(title, sub, trailing = '') {
    return `<div class="record"><div class="record-title">${title}<div class="meta">${escape(sub)}</div></div>${trailing}</div>`;
  }
  function metrics(items) {
    return `<div class="metrics">${items.map(([label, value, url]) => `<div class="metric"><span>${escape(label)}</span><strong>${url ? href(url, value) : escape(value)}</strong></div>`).join('')}</div>`;
  }
  function paged(data) {
    const makePage = (value, label) => {
      const params = new URLSearchParams(query);
      params.set('page', value);
      return href(path + '?' + params, label);
    };
    return `<nav class="pagination" aria-label="Phân trang">${data.page > 1 ? makePage(data.page - 1, 'Trang trước') : ''}
    <span>Trang ${data.page} · ${data.total} bản ghi</span>${data.page * data.limit < data.total ? makePage(data.page + 1, 'Trang sau') : ''}</nav>`;
  }
  function list(data, render, empty) {
    return compact(data.items, render, empty) + paged(data);
  }
  function search(label) {
    return `<form method="get" class="filters">${field('q', label, { value: query.get('q') || '', required: false, maxlength: 100 })}<button class="button quiet">Tìm</button></form>`;
  }

  function area(title, content, description = '') {
    if (disposed) return;
    document.title = title + ' · Hoper Hub';
    app.innerHTML = `<header class="screen-header"><h1>${escape(title)}</h1>${description ? `<p>${escape(description)}</p>` : ''}</header>${content}`;
  }

  const admissions = () => ['ceo','admissions'].includes(user.role);
  const academics = () => ['ceo','academic'].includes(user.role);
  const teacher = () => user.role === 'teacher';
  const schedules = () => teacher() ? '/teacher/schedule' : '/hub/schedule';
  const trials = () => teacher() ? '/teacher/trials' : '/hub/trials';
  const classes = () => teacher() ? '/teacher/classes' : '/hub/classes';

  async function options(endpoint, q = '') {
    const [resource, search] = endpoint.split('?');
    const params = new URLSearchParams(search);
    params.set('limit', 100);
    if (q) params.set('q', q);
    const result = await api(resource + '?' + params);
    const items = [...result.items];
    for (let page = 2; items.length < result.total; page++) {
      params.set('page', page);
      const next = await api(resource + '?' + params);
      if (!next.items.length) break;
      items.push(...next.items);
    }
    return items;
  }
  const lookup = endpoint => api(endpoint + (query.size ? '?' + query : ''));
  const scheduleRow = lesson => row(href(schedules() + '/' + lesson.id, lesson.class_name), hm(lesson.starts) + ' · ' + (lesson.teacher || 'Chưa phân công'), badge(lesson.status));
  const trialRow = trial => row(href(trials() + '/' + trial.id, trial.learner), hm(trial.starts) + ' · ' + trial.teacher, badge(trial.status));
  const invoiceRow = invoice => row(href('/hub/invoices/' + invoice.id, invoice.name), invoice.period + ' · ' + money(invoice.balance) + ' còn nợ', badge(invoice.status));
  const paymentRow = payment => row(href('/hub/invoices/' + payment.invoice_id, payment.name || payment.reference || 'Khoản thu'),
    payment.received_on + ' · ' + (labels[payment.method] || '') + (payment.reference ? ' · ' + payment.reference : ''), `<strong>${escape(money(payment.amount))}</strong>`);

  function reportMetrics(data, classId) {
    const overdue = new URLSearchParams({ incomplete: 'true', from: data.from, to: data.to });
    if (classId) overdue.set('class_id', classId);
    return [
      ...(data.admissions ? [['Đăng ký mới', data.admissions.received, '/hub/leads'], ['Lượt ghi danh', data.admissions.enrolled, '/hub/students']] : []),
      ...(data.academic ? [['Lớp trong kỳ', data.academic.classes, '/hub/classes'], ['Buổi trong kỳ', data.academic.sessions, '/hub/schedule'],
        ['Lượt có mặt', data.academic.present + ' / ' + data.academic.expected], ['Buổi đã qua chưa hoàn tất', data.academic.incomplete, '/hub/schedule?' + overdue]] : []),
      ...(data.finance ? [['Phát hành trong kỳ', money(data.finance.billed), '/hub/invoices'], ['Đã thu trong kỳ', money(data.finance.collected), '/hub/payments'],
        ['Công nợ cuối kỳ', money(data.finance.outstanding), '/hub/invoices']] : [])
    ];
  }

  async function dashboard() {
    const data = await api('/dashboard');
    if (user.role === 'admin') {
      area('Tổng quan quản trị', metrics([['Tài khoản', data.users, '/hub/admin/users'], ['Chờ kích hoạt', data.pending, '/hub/admin/users']]));
    } else if (teacher()) {
      area('Trang giáo viên', metrics([['Lớp đang phụ trách', data.classes, '/teacher/classes']]) +
        panel('Buổi dạy trong 7 ngày tới', compact(data.sessions, scheduleRow, 'Chưa có buổi được giao.')));
    } else {
      area('Tổng quan · ' + user.name, metrics(reportMetrics(data)) +
        (data.pending ? panel('Buổi đã qua chưa hoàn tất', compact(data.pending, scheduleRow, 'Không có buổi cần bổ sung.') +
          href('/hub/schedule?incomplete=true', 'Xem tất cả buổi cần bổ sung')) : ''),
        'Số liệu từ ' + data.from + ' đến ' + data.to + ' · giờ Việt Nam');
    }
  }

  async function adminPage(part) {
    if (part === 'audit') {
      const data = await lookup('/audit');
      area('Nhật ký hệ thống', search('Hành động hoặc mã bản ghi') + panel('Lịch sử thay đổi', list(data, item =>
        row(escape(item.action), timestamp(item.at) + ' · ' + (item.actor || 'Website') + ' · ' + item.target))));
      return;
    }
    const users = await lookup('/users');
    const roleOptions = Object.entries(roles).filter(([role]) => role !== 'parent');
    const invite = form(field('name', 'Tên hiển thị') + field('email', 'Email', { type: 'email', maxlength: 254 }) +
      field('role', 'Vai trò', { choices: placeholder(roleOptions) }), 'Tạo liên kết mời', 'user-invite');
    const accounts = list(users, account => {
      const header = row(escape(account.name), account.email + ' · ' + roles[account.role], badge(account.state));
      if (account.id === user.id || account.state === 'invited') {
        const lock = account.id !== user.id ? form(hidden('target', account.id) + hidden('state', 'locked'), 'Khóa lời mời', 'user-update') : '';
        return header + lock;
      }
      return header + `<details class="inline"><summary>Cập nhật quyền hoặc trạng thái</summary>${form(
        hidden('target', account.id) + (account.role === 'parent' ? '' : field('role', 'Vai trò', { choices: roleOptions, value: account.role })) +
        field('state', 'Trạng thái', { choices: [['active','Hoạt động'],['locked','Đã khóa']], value: account.state }),
        'Lưu tài khoản', 'user-update')}</details>`;
    });
    area('Quản trị tài khoản', details('Mời tài khoản', invite, true) + search('Tên hoặc email') + panel('Tài khoản', accounts));
  }

  async function leadPage(target) {
    if (!target) {
      const leads = await lookup('/leads');
      area('Hồ sơ tuyển sinh', search('Tên, liên hệ hoặc nguồn đăng ký') + panel('Đăng ký học thử', list(leads, lead =>
        row(href('/hub/leads/' + lead.id, lead.learner), lead.contact + ' · ' + lead.program + ' · ' + lead.source, badge(lead.status)))));
      return;
    }
    const lead = await api('/leads/' + target);
    let actions = '';
    if (!['closed','enrolled'].includes(lead.status)) {
      const operators = (await api('/operators')).items;
      actions += details('Phân công và ghi tư vấn', form(hidden('target', lead.id) +
        field('assigned', 'Người phụ trách', { choices: placeholder(selection(operators), 'Giữ phân công hiện tại'), value: lead.assigned || '', required: false }) +
        note('note', 'Ghi chú tư vấn', '', 1000, false), 'Lưu tư vấn', 'lead-update'));
      if (lead.status !== 'trial_scheduled') {
        const teachers = (await options('/teachers')).filter(item => item.state === 'active');
        actions += details('Đặt lịch học thử', form(hidden('lead_id', lead.id) +
          field('teacher_id', 'Giáo viên', { choices: placeholder(selection(teachers)) }) + times(), 'Đặt lịch', 'trial-create'));
        actions += details('Đóng hồ sơ', form(hidden('target', lead.id) + hidden('close', 'true') +
          note('note', 'Lý do đóng hồ sơ'), 'Đóng hồ sơ', 'lead-update'));
      }
    }
    if (lead.status === 'trial_done') {
      const [students, guardians] = await Promise.all([options('/students'), options('/guardians')]);
      const guardChoices = guardians.map(item => [item.id, item.name + ' · ' + item.contact]);
      actions = details('Xác nhận ghi danh', form(hidden('target', lead.id) +
        field('student_id', 'Hồ sơ học viên', { choices: placeholder(selection(students), 'Tạo hồ sơ mới'), required: false }) +
        field('student_name', 'Tên học viên nếu tạo mới', { value: lead.learner, required: false }) +
        field('guardian_id', 'Hồ sơ phụ huynh', { choices: placeholder(guardChoices, 'Tạo từ thông tin liên hệ'), required: false }),
        'Xác nhận ghi danh', 'lead-convert'), true) + actions;
    }
    if (lead.enrollment) {
      actions = panel('Ghi danh', `<div class="actions">${primary('/hub/classes?enrollment=' + lead.enrollment.id, 'Xếp hoặc chuyển lớp')}
        ${href('/hub/students/' + lead.enrollment.student_id, 'Mở hồ sơ học viên')}</div>`) + actions;
    }
    area(lead.learner, href('/hub/leads', 'Hồ sơ tuyển sinh') +
      panel('Thông tin đăng ký', badge(lead.status) + facts([['Người liên hệ', lead.contact], ['Kênh liên hệ', lead.channel],
        ['Chương trình', lead.program], ['Thời gian phù hợp', lead.availability], ['Nguồn', lead.source], ['Tiếp nhận', timestamp(lead.created)]])) +
      actions + panel('Lịch học thử', compact(lead.trials, item => row(href('/hub/trials/' + item.id, hm(item.starts)), item.outcome, badge(item.status)))) +
      panel('Lịch sử tư vấn', compact(lead.activities, item => row(escape(labels[item.kind] || item.kind),
        item.actor_name + ' · ' + timestamp(item.at) + (item.note ? ' · ' + item.note : '')))));
  }

  async function trialPage(target) {
    if (!target) {
      const data = await lookup('/trials');
      area('Lịch học thử', search('Học viên hoặc giáo viên') + panel('Các lịch đã đặt', list(data, trialRow)));
      return;
    }
    const trial = await api('/trials/' + target);
    const original = hidden('target', trial.id) + hidden('version', trial.version);
    let actions = '';
    if (admissions() && trial.status === 'scheduled') {
      const teachers = (await options('/teachers')).filter(item => item.state === 'active');
      actions = details('Ghi kết quả học thử', form(original +
        field('action', 'Kết quả', { choices: [['completed','Đã học thử'],['absent','Vắng'],['cancelled','Hủy']] }) +
        note('outcome', 'Kết quả hoặc lý do', '', 1000, false), 'Lưu kết quả', 'trial-update'), true) +
        details('Đổi lịch hoặc giáo viên', form(original + hidden('action', 'reschedule') +
          field('teacher_id', 'Giáo viên', { choices: selection(teachers), value: trial.teacher_id }) + times(trial),
          'Đổi lịch', 'trial-update'));
    }
    area(trial.learner, href(trials(), 'Lịch học thử') + panel('Chi tiết học thử', badge(trial.status) +
      facts([['Chương trình', trial.program], ['Giáo viên', trial.teacher], ['Bắt đầu', hm(trial.starts)],
        ['Kết thúc', hm(trial.ends)], ['Kết quả', trial.outcome]]) +
      (admissions() ? href('/hub/leads/' + trial.lead_id, 'Mở hồ sơ tuyển sinh') : '')) + actions, 'Giờ Việt Nam');
  }

  async function directoryPage(kind, target) {
    const info = { students: ['Học viên', '/students'], parents: ['Phụ huynh', '/guardians'], teachers: ['Giáo viên', '/teachers'] };
    const [title, endpoint] = info[kind];
    const base = '/hub/' + kind;
    if (!target) {
      const data = await lookup(endpoint);
      area(title, search('Tìm ' + title.toLowerCase()) + panel('Danh sách', list(data, item =>
        row(href(base + '/' + item.id, item.name), item.contact || '', item.state ? badge(item.state) : ''))));
      return;
    }
    const entry = await api(endpoint + '/' + target);
    let content;
    if (kind === 'students') {
      content = (academics() ? panel('Tiến độ học tập', href('/hub/growth-passport/' + entry.id, 'Mở Growth Passport')) : '') +
        panel('Phụ huynh liên kết', compact(entry.guardians, item => row(href('/hub/parents/' + item.id, item.name), item.contact))) +
        panel('Lịch sử ghi danh', compact(entry.enrollments, item => row(href('/hub/classes?enrollment=' + item.id, item.program), item.enrolled_on)));
    } else if (kind === 'parents') {
      content = panel('Liên hệ', facts([['Số điện thoại hoặc email', entry.contact]])) +
        panel('Học viên liên kết', compact(entry.students, item => href('/hub/students/' + item.id, item.name))) +
        (academics() ? await growth.parentAccess(entry.id) : '');
    } else {
      content = panel('Trạng thái tài khoản', badge(entry.state)) +
        panel('Phân công lớp', compact(entry.assignments, item =>
          row(href('/hub/classes/' + item.class_id, item.name), item.starts + ' · ' + (item.ends || 'Đang hiệu lực hoặc đã lên lịch')))) +
        (academics() ? details('Chỉnh hồ sơ giáo viên', form(hidden('target', entry.id) +
          field('name', 'Tên hiển thị', { value: entry.name }), 'Lưu hồ sơ', 'teacher-update')) : '');
    }
    area(entry.name, href(base, title) + content);
  }

  async function classPage(target) {
    const editFields = group => field('name', 'Tên lớp', { value: group?.name }) +
      field('capacity', 'Sĩ số tối đa', { type: 'number', value: group?.capacity || 8, min: 1, max: 100 });
    if (!target) {
      const data = await lookup('/classes');
      let actions = '';
      const enrollment = query.get('enrollment');
      if (enrollment && !teacher()) {
        const groups = await options('/classes');
        actions += panel('Xếp hoặc chuyển lớp', form(hidden('target', enrollment) +
          field('class_id', 'Lớp', { choices: placeholder(selection(groups)) }) +
          dateField('starts', 'Ngày bắt đầu'), 'Xác nhận xếp lớp', 'place'));
      }
      if (academics()) actions += details('Tạo lớp', form(editFields() + programField(), 'Tạo lớp', 'class-create'));
      area(teacher() ? 'Lớp của tôi' : 'Lớp học', actions + search('Tên lớp hoặc chương trình') +
        panel('Danh sách lớp', list(data, group =>
          row(href(classes() + '/' + group.id, group.name), group.program + ' · ' + (group.teacher || 'Chưa phân công'), `<span>${group.size}/${group.capacity}</span>`))));
      return;
    }
    const group = await api('/classes/' + target);
    let actions = '';
    if (academics()) {
      const teachers = (await options('/teachers')).filter(item => item.state === 'active');
      actions += details('Cập nhật lớp', form(hidden('target', group.id) + editFields(group), 'Lưu lớp', 'class-update'));
      actions += details('Phân công giáo viên', form(hidden('target', group.id) +
        field('teacher_id', 'Giáo viên', { choices: placeholder(selection(teachers)) }) +
        dateField('starts', 'Ngày hiệu lực'), 'Lưu phân công', 'assignment'));
    }
    if (!teacher()) {
      const enrollments = await options('/enrollments');
      actions += details('Xếp hoặc chuyển học viên vào lớp', form(hidden('class_id', group.id) +
        field('target', 'Lượt ghi danh', { choices: placeholder(enrollments.filter(entry => entry.program === group.program)
          .map(entry => [entry.id, entry.name + ' · ' + entry.enrolled_on])) }) + dateField('starts', 'Ngày bắt đầu'),
        'Xác nhận xếp lớp', 'place'));
    }
    area(group.name, href(classes(), teacher() ? 'Lớp của tôi' : 'Lớp học') +
      panel('Thông tin lớp', facts([['Chương trình', group.program], ['Giáo viên hiện tại', group.teacher],
        ['Sĩ số', group.students.length + ' / ' + group.capacity]]) +
        (teacher() || academics() ? href(schedules() + '?class_id=' + group.id, 'Xem lịch lớp') : '')) + actions +
      panel('Học viên hiện tại', compact(group.students, item => teacher() ? href('/teacher/growth-passport/' + item.id, item.name) : href('/hub/students/' + item.id, item.name))) +
      (!teacher() ? panel('Lịch sử xếp lớp', compact(group.memberships, item => row(escape(item.name), item.starts + ' · ' + (item.ends || 'Chưa kết thúc')))) +
        panel('Lịch sử phân công', compact(group.assignments, item => row(escape(item.name), item.starts + ' · ' + (item.ends || 'Chưa kết thúc')))) : ''));
  }

  function adjacentDate(day, days) {
    const date = new Date(day + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  async function schedulePage(target) {
    if (target) {
      await sessionPage(target);
      return;
    }
    if (query.get('incomplete') === 'true') {
      const [data, groups] = await Promise.all([lookup('/sessions'), options('/classes')]);
      const filters = `<form method="get" class="filters">${hidden('incomplete', 'true')}
        ${field('from', 'Từ ngày bắt đầu', { type: 'date', value: query.get('from') || '', required: false })}
        ${field('to', 'Đến ngày bắt đầu', { type: 'date', value: query.get('to') || '', required: false })}
        ${field('class_id', 'Lớp', { choices: placeholder(selection(groups), 'Tất cả lớp được giao'), value: query.get('class_id') || '', required: false })}
        <button class="button quiet">Lọc</button></form>`;
      area('Buổi đã qua chưa hoàn tất', href(schedules(), 'Quay lại lịch giảng dạy') + filters +
        panel('Buổi cần bổ sung', list(data, scheduleRow, 'Không có buổi cần bổ sung.')), 'Giờ Việt Nam');
      return;
    }
    const from = query.get('from') || today();
    const days = ['1','7'].includes(query.get('days')) ? Number(query.get('days')) : 7;
    const params = new URLSearchParams(query);
    params.set('from', from);
    params.set('days', days);
    const [data, groups] = await Promise.all([api('/sessions?' + params), options('/classes')]);
    const move = (amount, title) => {
      const next = new URLSearchParams(params);
      next.set('from', adjacentDate(from, amount));
      next.delete('page');
      return href(schedules() + '?' + next, title);
    };
    const filters = `<form method="get" class="filters">${dateField('from', 'Từ ngày', from)}
      ${field('days', 'Chế độ', { choices: [['1','Ngày'],['7','Tuần']], value: String(days) })}
      ${field('class_id', 'Lớp', { choices: placeholder(selection(groups), 'Tất cả lớp được giao'), value: query.get('class_id') || '', required: false })}
      <button class="button quiet">Xem lịch</button></form>`;
    const create = academics() ? details('Tạo lịch lớp', form(field('class_id', 'Lớp', { choices: placeholder(selection(groups)) }) +
      times() + field('weeks', 'Lặp hằng tuần (số tuần gồm buổi đầu)', { type: 'number', min: 1, max: 26, value: 1 }),
      'Tạo lịch', 'schedule-create')) : '';
    const byDay = Map.groupBy(data.items, row => row.date);
    const dates = Array.from({ length: days }, (_, index) => adjacentDate(from, index));
    const dayList = dates.map(day => panel(day, compact(byDay.get(day) || [], scheduleRow, 'Chưa có lịch.'))).join('');
    area('Lịch giảng dạy', create + filters + href(schedules() + '?incomplete=true', 'Xem buổi đã qua chưa hoàn tất') +
      `<nav class="pagination" aria-label="Đổi khoảng lịch">${move(-days,'Kỳ trước')}${move(days,'Kỳ sau')}</nav>` +
      dayList + paged(data), 'Giờ Việt Nam');
  }

  async function sessionPage(target) {
    const lesson = await api('/sessions/' + target);
    const common = hidden('target', lesson.id) + hidden('version', lesson.version);
    let work = '';
    if (lesson.status !== 'cancelled') {
      const attendance = new Map(lesson.attendance.map(entry => [entry.student_id, entry.status]));
      const choices = placeholder(['present','late','excused','absent'].map(value => [value, labels[value]]), 'Chưa ghi nhận');
      work = panel('Điểm danh', lesson.students.length ? form(common +
        `<div class="roll">${lesson.students.map(student => field('student:' + student.id, student.name,
          { choices, value: attendance.get(student.id) || '', required: false })).join('')}</div>`,
        'Lưu điểm danh', 'attendance') : '<p class="muted">Buổi này chưa có học viên trong danh sách.</p>') +
        panel('Nhật ký buổi học', form(common + note('note', 'Nội dung đã dạy và lưu ý', lesson.lesson_log, 4000), 'Lưu nhật ký', 'lesson-log'));
    }
    let actions = '';
    if (academics()) {
      const history = await api('/sessions/' + target + '/history');
      actions += details('Lịch sử thay đổi', compact(history.items, item => row(escape(labels[item.action]),
        timestamp(item.previous_start) + ' → ' + timestamp(item.new_start) + ' · ' + item.reason)));
      if (lesson.status === 'scheduled' && !lesson.attendance.length && !lesson.lesson_log) {
        const teachers = (await options('/teachers')).filter(item => item.state === 'active');
        actions = details('Đổi riêng buổi này', form(common + hidden('action','reschedule') +
          times(lesson) + field('reason', 'Lý do', { maxlength: 300 }), 'Lưu giờ mới', 'session-change')) +
          details('Phân công dạy thay', form(common + hidden('action','substitute') +
            field('teacher_id','Giáo viên', { choices: placeholder(selection(teachers), 'Giáo viên chính'), value: lesson.substitute || '', required: false }) +
            field('reason','Lý do', { maxlength: 300 }), 'Lưu phân công', 'session-change')) +
          details('Hủy buổi', form(common + hidden('action','cancel') + field('reason','Lý do', { maxlength: 300 }), 'Hủy buổi', 'session-change')) + actions;
      }
      if (lesson.status === 'cancelled' && !lesson.makeup_for) {
        actions = details('Tạo buổi học bù', form(common + times(), 'Tạo lịch học bù', 'makeup')) + actions;
      }
    }
    area(lesson.class_name, href(schedules(), 'Lịch giảng dạy') + panel('Chi tiết buổi học', badge(lesson.status) +
      facts([['Bắt đầu', hm(lesson.starts)], ['Kết thúc', hm(lesson.ends)], ['Giáo viên', lesson.teacher],
        ['Loại buổi', lesson.makeup_for ? 'Học bù' : lesson.recurring_id ? 'Lịch lặp' : 'Buổi lẻ']])) + work + actions, 'Giờ Việt Nam');
  }

  async function invoicePage(target) {
    if (!target) {
      const [data, enrollments] = await Promise.all([lookup('/invoices'), options('/enrollments')]);
      const fields = field('enrollment_id', 'Lượt ghi danh', { choices: placeholder(enrollments.map(entry =>
        [entry.id, entry.name + ' · ' + entry.program + ' · ' + entry.enrolled_on])) }) +
        field('period', 'Kỳ học phí (YYYY-MM)', { value: today().slice(0, 7), maxlength: 7 }) +
        dateField('due_on', 'Hạn thanh toán') +
        field('amount', 'Số tiền (VND)', { type: 'number', min: 1, max: 1000000000 });
      area('Hóa đơn học phí', details('Tạo hóa đơn nháp', form(fields, 'Tạo hóa đơn', 'invoice-create')) +
        search('Tên học viên hoặc kỳ học phí') + panel('Danh sách hóa đơn', list(data, invoiceRow)));
      return;
    }
    const invoice = await api('/invoices/' + target);
    let actions = '';
    if (invoice.status === 'draft') {
      actions = panel('Phát hành', form(hidden('target', target), 'Phát hành hóa đơn', 'invoice-issue'));
    } else if (invoice.balance > 0) {
      const fields = hidden('invoice_id', target) + field('amount', 'Số tiền nhận (VND)', { type: 'number', min: 1, max: invoice.balance }) +
        dateField('received_on', 'Ngày nhận') + field('method','Phương thức', { choices: [['cash','Tiền mặt'],['transfer','Chuyển khoản']] }) +
        field('reference', 'Tham chiếu giao dịch (bắt buộc khi chuyển khoản)', { required: false, maxlength: 100 });
      actions = details('Ghi khoản thu', form(fields, 'Ghi nhận thanh toán', 'payment-create'), true);
    }
    area('Hóa đơn · ' + invoice.name, href('/hub/invoices', 'Hóa đơn học phí') +
      panel('Chi tiết học phí', badge(invoice.status) + facts([['Kỳ', invoice.period], ['Hạn thanh toán', invoice.due_on],
        ['Ngày phát hành', invoice.issued_on], ['Phải thu', money(invoice.amount)], ['Đã thu', money(invoice.collected)], ['Còn nợ', money(invoice.balance)]])) +
      actions + panel('Giao dịch gốc', compact(invoice.payments, payment => paymentRow(payment) +
        `<p class="meta">${payment.reconciled_at ? 'Đã đối soát ' + escape(timestamp(payment.reconciled_at)) : 'Chưa đối soát'}</p>`)));
  }

  async function paymentsPage() {
    const data = await lookup('/payments');
    area('Đối soát học phí', search('Học viên hoặc tham chiếu giao dịch') + panel('Các khoản thu', list(data, payment =>
      paymentRow(payment) + (payment.reconciled_at ? `<p class="meta">Đã đối soát ${escape(timestamp(payment.reconciled_at))}</p>` :
        form(hidden('target', payment.id), 'Xác nhận đã đối soát', 'payment-reconcile')))));
  }

  async function reportsPage() {
    const data = await lookup('/reports');
    const groups = ['ceo','academic','admissions'].includes(user.role) ? await options('/classes') : [];
    const filters = `<form method="get" class="filters">${dateField('from', 'Từ ngày', data.from)}${dateField('to', 'Đến ngày', data.to)}
      ${groups.length ? field('class_id','Lớp', { choices: placeholder(selection(groups),'Tất cả lớp'), required: false, value: query.get('class_id') || '' }) : ''}
      ${data.admissions || data.finance ? field('source','Nguồn tuyển sinh', { required: false, maxlength: 100, value: query.get('source') || '' }) : ''}
      <button class="button quiet">Lọc báo cáo</button></form>`;
    area('Báo cáo vận hành', filters + metrics(reportMetrics(data, query.get('class_id'))) +
      (data.admissions ? panel('Đăng ký gốc', list(data.admissions.leads, entry =>
        row(href('/hub/leads/' + entry.id, entry.learner), entry.source + ' · ' + timestamp(entry.created), badge(entry.status)))) +
        panel('Lượt ghi danh trong kỳ', list(data.admissions.enrollments, entry =>
          row(href('/hub/students/' + entry.student_id, entry.name), entry.program + ' · ' + entry.enrolled_on))) : '') +
      (data.academic ? panel('Lớp và chuyên cần', list(data.academic.rows, lesson =>
        scheduleRow(lesson) + `<p class="meta">${lesson.present} có mặt · ${lesson.recorded} đã ghi nhận / ${lesson.roster} học viên</p>`)) : '') +
      (data.finance ? panel('Hóa đơn đến cuối kỳ', list(data.finance.invoices, invoiceRow)) +
        panel('Khoản thu trong kỳ', list(data.finance.payments, paymentRow)) +
        panel('Đối chiếu theo tháng', href('/hub/finance-periods?period=' + data.to.slice(0,7), 'Xem thu chi và lương đã duyệt')) : ''), 'Số liệu theo giờ Việt Nam');
  }

  function showInvite(result, form) {
    const container = form.querySelector('.feedback');
    container.textContent = 'Liên kết dùng một lần, hết hạn sau 48 giờ. Gửi riêng cho người được mời.';
    const link = document.createElement('input');
    link.value = location.origin + result.invitePath;
    link.readOnly = true;
    link.setAttribute('aria-label', 'Liên kết mời');
    container.append(link);
    link.select();
  }

  const commands = {
    'user-invite': { endpoint: '/users', success: showInvite },
    'user-update': { endpoint: '/users/:id', method: 'PATCH' },
    'lead-update': { endpoint: '/leads/:id', method: 'PATCH', prepare: body => ({ ...body, assigned: body.assigned || undefined, close: body.close === 'true' }) },
    'trial-create': { endpoint: '/trials', url: data => '/hub/trials/' + data.id },
    'trial-update': { endpoint: '/trials/:id', method: 'PATCH' },
    'lead-convert': { endpoint: '/leads/:id/convert' },
    'teacher-update': { endpoint: '/teachers/:id', method: 'PATCH' },
    'class-create': { endpoint: '/classes', url: data => '/hub/classes/' + data.id },
    'class-update': { endpoint: '/classes/:id', method: 'PATCH' },
    assignment: { endpoint: '/classes/:id/assignments' },
    place: { endpoint: '/enrollments/:id/place', url: (_data, body) => '/hub/classes/' + body.class_id },
    'schedule-create': { endpoint: '/sessions', keyed: true, url: data => schedules() + '/' + data.sessions[0] },
    'session-change': { endpoint: '/sessions/:id/reschedule' },
    makeup: { endpoint: '/sessions/:id/makeup', url: data => schedules() + '/' + data.id },
    attendance: {
      endpoint: '/sessions/:id/attendance', method: 'PUT',
      prepare: body => ({ version: body.version, entries: Object.entries(body).filter(([name, value]) => name.startsWith('student:') && value)
        .map(([name, value]) => ({ student_id: name.slice(8), status: value })) })
    },
    'lesson-log': { endpoint: '/sessions/:id/lesson-log', method: 'PUT' },
    'invoice-create': { endpoint: '/invoices', url: data => '/hub/invoices/' + data.id },
    'invoice-issue': { endpoint: '/invoices/:id/issue' },
    'payment-create': { endpoint: '/payments', keyed: true },
    'payment-reconcile': { endpoint: '/payments/:id/reconcile' }
  };

  const growth = createGrowthPages({
    api, lookup, options, path, query, labels, area, panel, details, compact, row, list, facts, search,
    form, field, note, times, dateField, hidden, placeholder, selection, programField,
    href, primary, badge, escape, hm, timestamp, today, home: () => homeFor(user.role), academics, showInvite
  });
  Object.assign(commands, growth.commands);
  const scale = createScalePages({
    api, lookup, options, query, area, panel, details, compact, row, list, facts, search, metrics,
    form, field, note, dateField, hidden, placeholder, selection, href, badge, escape, timestamp, today, money,
    user: () => user
  });
  Object.assign(commands, scale.commands);

  const retries = new WeakMap();
  async function handleSubmit(event) {
    const form = event.target;
    const command = commands[form.dataset.action];
    if (!command) return;
    event.preventDefault();
    const feedback = form.querySelector('.feedback');
    const button = form.querySelector('button[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    feedback.textContent = 'Đang lưu…';
    feedback.classList.remove('error');
    const { target, ...fields } = Object.fromEntries(new FormData(form));
    for (const key of ['amount','capacity','weeks','version']) if (Object.hasOwn(fields, key)) fields[key] = Number(fields[key]);
    try {
      const body = command.prepare ? await command.prepare(fields) : fields;
      let key;
      if (command.keyed) {
        const signature = JSON.stringify(body);
        const previous = retries.get(form);
        key = previous?.signature === signature ? previous.key : uniq();
        retries.set(form, { signature, key });
      }
      const result = await api(command.endpoint.replace(':id', encodeURIComponent(target || '')), { method: command.method || 'POST', body, key });
      feedback.textContent = 'Đã lưu.';
      retries.delete(form);
      if (command.success) command.success(result, form);
      else if (command.url) location.assign(command.url(result, body));
      else location.reload();
    } catch (error) {
      feedback.classList.add('error');
      feedback.textContent = error.message;
      if (error.code === 'STALE_VERSION' || error.code === 'AUTH_REQUIRED') {
        const link = document.createElement('a');
        link.href = error.code === 'AUTH_REQUIRED' ? '/login' : location.href;
        link.textContent = error.code === 'AUTH_REQUIRED' ? 'Đăng nhập' : 'Tải bản mới';
        feedback.append(' ', link);
      }
    } finally {
      button.disabled = false;
    }
  }

  async function start() {
    const [, root, part, detail, subpage, item] = path.split('/');
    try {
      const home = homeFor(user.role);
      if (root === 'parent') {
        if (part === 'notifications') await scale.pages.notifications();
        else await growth.portal(part, detail, subpage, item);
        return;
      }
      if (!part) { await dashboard(); return; }
      const section = path.split('/').slice(0, part === 'admin' ? 4 : 3).join('/');
      if (!nav.some(([url, , allowed]) => url === section && allowed.includes(user.role))) {
        area('Trang này chưa khả dụng', href(home, 'Tổng quan'));
        return;
      }
      if (part === 'admin') await adminPage(detail);
      else if (part === 'leads') await leadPage(detail);
      else if (part === 'trials') await trialPage(detail);
      else if (['students','parents','teachers'].includes(part)) await directoryPage(part, detail);
      else if (part === 'classes') await classPage(detail);
      else if (part === 'schedule') await schedulePage(detail);
      else if (part === 'invoices') await invoicePage(detail);
      else if (part === 'payments') await paymentsPage();
      else if (part === 'reports') await reportsPage();
      else if (growth.pages[part]) await growth.pages[part](detail);
      else if (scale.pages[part]) await scale.pages[part](detail);
    } catch (error) {
      if (disposed) return;
      if (error.code === 'AUTH_REQUIRED') { location.replace('/login'); return; }
      area('Không tải được dữ liệu', `<p role="alert">${escape(error.message)}</p>` + href(location.href, 'Thử lại'));
    }
  }
  app.addEventListener('submit', handleSubmit);
  start();
  return () => {
    disposed = true;
    app.removeEventListener('submit', handleSubmit);
    app.replaceChildren();
  };
}
