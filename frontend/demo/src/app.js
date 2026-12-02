const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const storageKey = 'hoper-workspace-demo-v1';
const fullAccess = ['ceo', 'academic'];
const calendarModes = ['Year', 'Month', 'Week', 'Day', 'Agenda', 'Multi-Day', 'Multi-Week'];
const viewLabels = { list: 'Danh sách', table: 'Bảng', board: 'Kanban' };
const attendanceOptions = ['Chưa ghi nhận', 'Có mặt', 'Đi muộn', 'Vắng có phép', 'Vắng'];
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}

let saved = loadData();
const state = {
  role: roles[saved.role] ? saved.role : 'ceo',
  module: 'overview', filter: 0, detail: '', detailTab: 'Thông tin',
  day: today, calendarMode: calendarModes.includes(saved.calendarMode) ? saved.calendarMode : 'Week',
  scheduleFilter: 'all', query: '', date: today, collapsed: false, mobileDetail: false
};
const text = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
const button = (name, label, attrs = '') => `<button type="button" class="icon-button" title="${label}" aria-label="${label}" ${attrs}>${icon(name)}</button>`;
const avatar = (initials, color = 'blue') => `<span class="avatar ${color}">${text(initials)}</span>`;
const displayDate = (date, options) => new Intl.DateTimeFormat('vi-VN', options).format(typeof date === 'string' ? parseDate(date) : date);
const shortDate = (date) => displayDate(date, { day: '2-digit', month: '2-digit' });
const longDate = (date) => displayDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function persist(changes) {
  const updated = { ...saved, ...changes };
  try {
    localStorage.setItem(storageKey, JSON.stringify(updated));
    saved = updated;
    return true;
  } catch {
    notify('Trình duyệt không lưu được thay đổi.');
    return false;
  }
}

let toastTimer;
function notify(message) {
  toast.innerHTML = icon('check', 16) + text(message);
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3500);
}

function allowedModules() {
  if (fullAccess.includes(state.role)) return Object.keys(modules);
  return {
    teacher: ['overview', 'classes', 'calendar', 'students', 'academic', 'tasks', 'settings'],
    student: ['overview', 'calendar', 'academic', 'settings'],
    parent: ['overview', 'calendar', 'academic', 'settings'],
    admin: ['overview', 'settings']
  }[state.role];
}

function allowedSessions() {
  if (fullAccess.includes(state.role)) return schedule;
  if (state.role === 'teacher') return schedule.filter((session) => session.teacher === roles.teacher.name);
  if (['student', 'parent'].includes(state.role)) return schedule.filter((session) => ['s1', 's5'].includes(session.id));
  return [];
}

function navItems() {
  const { module, role } = state;
  if (module === 'overview' && role === 'admin') return ['Tổng quan'];
  if (module === 'settings') return role === 'admin' ? modules.settings.items : modules.settings.items.slice(0, 2);
  if (module === 'academic' && ['student', 'parent'].includes(role)) {
    return role === 'student' ? ['Growth Passport', 'Phản hồi học viên'] : ['Growth Passport'];
  }
  if (module === 'academic' && role === 'teacher') return ['Chương trình học'];
  if (module === 'students' && role === 'teacher') return ['Tất cả học viên', 'Đang học'];
  return modules[module].items;
}

function canRecordSession(session) {
  return fullAccess.includes(state.role) || (state.role === 'teacher' && session.teacher === roles.teacher.name);
}

function getRows(module) {
  const section = module === state.module ? navItems()[state.filter] : '';
  if (module === 'students') {
    if (section === 'Phụ huynh') return records.guardians;
    if (section === 'Tiến độ học tập') return records.academic.filter((row) => row.type === 'Growth Passport').map((row) => ({ ...row, type: section }));
    if (state.role === 'teacher') return records.students.filter((row) => row.type === 'Đang học');
  }
  if (module === 'teachers' && section === 'Lịch rảnh') return records.availability;
  if (module === 'academic' && (state.role === 'student' || fullAccess.includes(state.role)) && section === 'Phản hồi học viên') {
    return (saved.feedback || []).map((item) => ({ ...item, type: 'Phản hồi học viên' }));
  }
  if (module === 'academic' && !fullAccess.includes(state.role)) {
    return records.academic.filter((row) => row.type === (state.role === 'teacher' ? 'Chương trình học' : 'Growth Passport'));
  }
  if (module === 'classes' && section === 'Điểm danh') {
    return allowedSessions().filter((session) => session.type === 'Lớp học').map((session) => ({
      id: session.id, session: session.id, title: session.title, type: sessionStatus(session), subtitle: session.teacher + ' · ' + shortDate(session.date)
    }));
  }
  if (state.role === 'teacher' && module === 'classes') return records.classes.filter((row) => allowedSessions().some((session) => session.id === row.session));
  if (state.role === 'teacher' && module === 'tasks') return records.tasks.filter((row) => row.subtitle.startsWith('Ngọc Mai')).map(taskStatus);
  if (module === 'tasks') return records.tasks.map(taskStatus);
  return records[module] || [];
}

function taskStatus(task) {
  const session = schedule.find((item) => item.id === task.session);
  const completed = saved.tasks?.[task.id] || (session && attendanceCount(session) === session.count);
  return completed ? { ...task, type: 'Đã hoàn tất' } : task;
}

function attendanceCount(session) {
  return Object.values(saved.sessions?.[session.id]?.attendance || {}).filter((value) => value !== attendanceOptions[0]).length;
}

function sessionStatus(session) {
  const count = attendanceCount(session);
  if (count === session.count) return 'Đã ghi nhận';
  return count ? 'Chưa hoàn tất' : session.status;
}

function tone(type) {
  if (/Chờ|Chưa|Học thử|Cần xử lý/.test(type)) return 'amber';
  if (/Đã|Đang học|Có mặt/.test(type)) return 'green';
  if (/Coaching|Workshop|Growth/.test(type)) return 'purple';
  return 'blue';
}

function badge(label, color = tone(label)) {
  return `<span class="badge ${color}"><span></span>${text(label)}</span>`;
}

function route(module = state.module, detail = state.detail, filter = state.filter, mobileDetail = true) {
  const values = new URLSearchParams();
  if (detail) values.set('detail', detail);
  if (filter) values.set('view', filter);
  const query = values.toString();
  if ('#' + module + (query ? '?' + query : '') === location.hash) {
    state.mobileDetail = mobileDetail;
    render();
    return;
  }
  nextMobileDetail = mobileDetail;
  location.hash = module + (query ? '?' + query : '');
}

let nextMobileDetail = false;
function readRoute() {
  const [path, query] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(query);
  const module = allowedModules().includes(path) ? path : 'overview';
  if (state.module !== module) state.query = '';
  state.module = module;
  const index = Number(params.get('view'));
  state.filter = Number.isInteger(index) && navItems()[index] ? index : 0;
  state.detail = params.get('detail') || '';
  state.detailTab = 'Thông tin';
  state.mobileDetail = nextMobileDetail;
  nextMobileDetail = false;
}

function renderRail() {
  const items = allowedModules().filter((key) => key !== 'settings').map((key) => {
    const module = modules[key];
    return `<button type="button" class="rail-button ${state.module === key ? 'active' : ''}" data-module="${key}" title="${module.title}" aria-label="${module.title}" ${state.module === key ? 'aria-current="page"' : ''}>${icon(module.icon, 19)}</button>`;
  }).join('');
  return `<nav class="rail" aria-label="Các khu vực">
    <button type="button" class="rail-logo" data-module="overview" aria-label="Hoper Hub" title="Hoper Hub">${icon('logo', 19)}</button>
    <div class="rail-items">${items}</div>
    <div class="rail-bottom">
      <button type="button" class="rail-button ${state.module === 'settings' ? 'active' : ''}" data-module="settings" title="Cài đặt" aria-label="Cài đặt">${icon('settings', 19)}</button>
      <button type="button" class="rail-profile" data-action="account" title="Tài khoản demo" aria-label="Tài khoản demo">${avatar(roles[state.role].initials)}</button>
    </div>
  </nav>`;
}

function renderSidebar() {
  const items = navItems();
  const symbols = [modules[state.module].icon, 'clock', 'chart', 'calendar', 'users', 'message', 'list'];
  const shortcuts = allowedModules().filter((key) => ['calendar', 'classes', 'tasks'].includes(key));
  return `<aside class="sidebar" aria-label="Điều hướng trong khu vực">
    <div class="brand"><div><strong>Hoper Hub</strong><span>Hoper English</span></div>${button('panel', 'Thu gọn thanh bên', 'data-action="sidebar"')}</div>
    <div class="sidebar-content">
      <p class="nav-label">${state.module === 'overview' ? 'WORKSPACE' : text(modules[state.module].title)}</p>
      ${items.map((item, index) => `<button type="button" class="side-link ${index === state.filter ? 'active' : ''}" data-filter="${index}" ${index === state.filter ? 'aria-current="page"' : ''}>${icon(symbols[index], 16)}<span>${item}</span></button>`).join('')}
      ${state.module === 'overview' && shortcuts.length ? `<div class="side-separator"></div><p class="nav-label">TRUY CẬP NHANH</p>${shortcuts.map((key) => `<button type="button" class="side-link" data-module="${key}">${icon(modules[key].icon, 16)}<span>${modules[key].title}</span></button>`).join('')}` : ''}
    </div>
    <button type="button" class="sidebar-account" data-action="account">${avatar(roles[state.role].initials)}<span><strong>${roles[state.role].name}</strong><small>${roles[state.role].title}</small></span>${icon('down', 15)}</button>
  </aside>`;
}

function renderHeader() {
  return `<header class="topbar">
    <div class="breadcrumb">${button('panel', 'Hiện hoặc ẩn thanh bên', 'data-action="sidebar"')}<span>Workspace</span>${icon('right', 13)}<strong>${modules[state.module].title}</strong></div>
    <div class="header-actions">
      <button type="button" class="search-trigger" data-action="search">${icon('search', 17)}<span>Tìm kiếm</span><kbd>Ctrl K</kbd></button>
      <button type="button" class="icon-button notification" data-action="notifications" title="Thông báo" aria-label="Thông báo">${icon('bell', 19)}${pendingSessions().length ? '<i></i>' : ''}</button>
      <span class="header-divider"></span>
      <button type="button" class="header-avatar" data-action="account" aria-label="Tài khoản demo">${avatar(roles[state.role].initials)}${icon('down', 13)}</button>
    </div>
  </header>`;
}

function pendingSessions() {
  return allowedSessions().filter((session) => canRecordSession(session) && sessionStatus(session).startsWith('Chưa'));
}

function stat(label, value, hint, symbol, color, destination, filter = 0) {
  return `<button type="button" class="stat" data-module="${destination}" data-start-filter="${filter}">
    <span class="stat-icon ${color}">${icon(symbol, 17)}</span><span class="stat-label">${label}</span>
    <strong>${value}</strong><small>${hint}</small>
  </button>`;
}

function overviewStats() {
  const sessionsToday = allowedSessions().filter((session) => session.date === today).length;
  if (['student', 'parent'].includes(state.role)) {
    return stat('Buổi học hôm nay', sessionsToday, 'Theo lịch của Minh Anh', 'calendar', 'blue', 'calendar') +
      stat('Báo cáo tiến độ', 1, 'Growth Passport đã công bố', 'academic', 'purple', 'academic');
  }
  const attendance = stat('Chờ điểm danh', pendingSessions().length, 'Buổi cần ghi nhận', 'clock', 'amber', 'classes', 3);
  const classes = stat('Lớp đang học', records.classes.filter((item) => item.type === 'Đang học' && allowedSessions().some((session) => session.id === item.session)).length, 'Theo danh sách lớp', 'book', 'purple', 'classes', 1);
  const todaysSchedule = stat('Buổi học hôm nay', sessionsToday, 'Theo lịch giảng dạy', 'calendar', 'blue', 'calendar');
  if (state.role === 'academic') {
    return todaysSchedule + classes + attendance +
      stat('Phản hồi học viên', (saved.feedback || []).length, 'Phản hồi đã gửi', 'message', 'green', 'academic', 4);
  }
  if (state.role === 'ceo') {
    return todaysSchedule + classes + attendance +
      stat('Chờ thanh toán', records.finance.filter((item) => item.type === 'Chờ thanh toán').length, 'Hóa đơn học phí', 'wallet', 'green', 'finance', 1);
  }
  return todaysSchedule + classes + attendance;
}

function weekStart(date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}

function scheduleRows(sessions) {
  if (!sessions.length) return empty('Chưa có buổi học', 'Thử chọn ngày hoặc bộ lọc khác.', 'calendar');
  const selected = currentDetail()?.id;
  return sessions.map((item) => `<button type="button" class="schedule-row ${selected === item.id ? 'selected' : ''}" data-detail="${item.id}">
    <span class="schedule-time"><strong>${item.time}</strong><small>${item.end}</small></span>
    <span class="event-line ${item.type === 'Lớp học' ? 'blue' : tone(item.type)}"></span>
    <span class="schedule-name"><strong>${text(item.title)}</strong><small>${text(item.teacher)} <b>·</b> ${text(item.room)}</small></span>
    ${badge(sessionStatus(item))}<span class="row-chevron">${icon('right', 15)}</span>
  </button>`).join('');
}

function renderOverview() {
  const role = roles[state.role];
  if (state.role === 'admin') return `<div class="workspace-body"><h1>Tổng quan quản trị</h1><p class="muted">Quản lý quyền truy cập vào workspace.</p><button class="primary" data-module="settings" data-start-filter="2">${icon('settings', 17)} Quản trị tài khoản</button></div>`;
  if (state.filter === 1) return `<div class="workspace-body"><h1>Hoạt động gần đây</h1>${activityFeed()}</div>`;
  if (state.filter === 2) return `<div class="workspace-body"><h1>Hiệu suất vận hành</h1><p class="muted">${text(longDate(today))}</p><div class="stats">${overviewStats()}</div>${activityFeed()}</div>`;
  const start = weekStart(parseDate(state.day));
  const sessions = allowedSessions().filter((item) => item.date === state.day && (state.scheduleFilter === 'all' || item.type === state.scheduleFilter));
  const pending = pendingSessions();
  return `<div class="workspace-body overview">
    <div class="welcome">
      <div><p class="date-label">${icon('calendar', 15)} ${text(longDate(today))}</p><h1>Chào ${role.name}!</h1><p class="muted">${['student', 'parent'].includes(state.role) ? 'Lịch học và tiến độ tại Hoper English.' : 'Đây là những việc đang diễn ra tại Hoper English.'}</p></div>
      ${state.role === 'student'
        ? `<button type="button" class="primary" data-action="feedback">${icon('message', 17)} Phản hồi tuần</button>`
        : `<button type="button" class="primary" data-module="calendar">${icon('calendar', 17)} Xem lịch</button>`}
    </div>
    <div class="stats">${overviewStats()}</div>
    <section class="card schedule-card" aria-labelledby="schedule-heading">
      <div class="card-header"><div><h2 id="schedule-heading">Lịch hoạt động</h2><p>${text(longDate(state.day))}</p></div><div class="date-controls">
        ${button('left', 'Tuần trước', 'data-week="-7"')}<button type="button" class="small-button" data-action="today">Hôm nay</button>${button('right', 'Tuần sau', 'data-week="7"')}
      </div></div>
      <div class="week-strip">${Array.from({ length: 7 }, (_, index) => {
        const day = addDays(start, index);
        const key = dateKey(day);
        return `<button class="week-day ${state.day === key ? 'active' : ''}" type="button" data-day="${key}" aria-label="${text(longDate(key))}" aria-pressed="${state.day === key}"><span>${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][index]}</span><strong>${day.getDate()}</strong><i class="${allowedSessions().some((item) => item.date === key) ? 'has-events' : ''}"></i></button>`;
      }).join('')}</div>
      <div class="schedule-filter"><span>${sessions.length} hoạt động</span><label><span class="sr-only">Loại hoạt động</span><select id="schedule-filter"><option value="all">Tất cả hoạt động</option>${['Lớp học', 'Học thử', 'Coaching', 'Workshop'].map((type) => `<option ${state.scheduleFilter === type ? 'selected' : ''}>${type}</option>`).join('')}</select></label></div>
      <div class="schedule-rows">${scheduleRows(sessions)}</div>
    </section>
    ${allowedModules().includes('tasks') ? `<section class="card tasks-preview"><div class="card-header"><div><h2>Cần xử lý</h2><p>${pending.length ? 'Các buổi chưa ghi nhận điểm danh' : 'Không có buổi chờ điểm danh'}</p></div><button type="button" class="text-button" data-module="tasks">Tất cả công việc ${icon('right', 14)}</button></div>
      ${pending.slice(0, 2).map((item) => `<button class="mini-row" type="button" data-detail="${item.id}"><span class="stat-icon amber">${icon('tasks', 16)}</span><span><strong>Điểm danh lớp ${text(item.title.split(' · ')[0])}</strong><small>${text(item.teacher)} · ${shortDate(item.date)}</small></span>${icon('right', 15)}</button>`).join('')}
    </section>` : ''}
  </div>`;
}

function activityFeed() {
  const recent = allowedSessions().filter((item) => saved.sessions?.[item.id]);
  if (!recent.length) return `<div class="card">${empty('Chưa có hoạt động mới', 'Điểm danh hoặc ghi nhận buổi học để xem tại đây.', 'clock')}</div>`;
  return `<div class="card activity-feed">${scheduleRows(recent)}</div>`;
}

function empty(title, summary, symbol = 'search') {
  return `<div class="empty"><span class="stat-icon blue">${icon(symbol, 20)}</span><strong>${title}</strong><p>${summary}</p></div>`;
}

function visibleRows() {
  const rows = getRows(state.module);
  const label = navItems()[state.filter];
  const showAll = label.startsWith('Tất cả') || (state.module === 'classes' && label === 'Điểm danh');
  const query = state.query.trim().toLocaleLowerCase('vi');
  return rows.filter((item) => (showAll || item.type === label) &&
    [item.title, item.subtitle, item.type].some((field) => String(field || '').toLocaleLowerCase('vi').includes(query)));
}

function renderRows(rows, view) {
  if (!rows.length) return empty('Chưa có dữ liệu phù hợp', 'Thử đổi bộ lọc hoặc từ khóa tìm kiếm.');
  if (view === 'table') {
    return `<div class="table-scroll"><table><thead><tr><th scope="col">Tên</th><th scope="col">Chi tiết</th><th scope="col">Trạng thái</th>${state.module === 'finance' ? '<th scope="col" class="numeric">Số tiền</th>' : ''}</tr></thead>
      <tbody>${rows.map((item) => `<tr class="${state.detail === item.id ? 'selected' : ''}"><td><button class="text-button" type="button" data-detail="${item.id}">${text(item.title)}</button></td><td>${text(item.subtitle)}</td><td>${badge(item.type)}</td>${state.module === 'finance' ? `<td class="numeric">${money.format(item.amount)}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  }
  if (view === 'board') {
    const stages = state.filter ? [navItems()[state.filter]] : [...new Set(getRows(state.module).map((item) => item.type))];
    return `<div class="board">${stages.map((stage) => {
      const items = rows.filter((item) => item.type === stage);
      return `<section class="board-column"><h2>${text(stage)} <span>${items.length}</span></h2>${items.map((item) => `<button type="button" class="board-card ${state.detail === item.id ? 'selected' : ''}" data-detail="${item.id}"><strong>${text(item.title)}</strong><small>${text(item.subtitle)}</small></button>`).join('')}</section>`;
    }).join('')}</div>`;
  }
  return rows.map((item) => `<button class="data-row ${state.detail === item.id ? 'selected' : ''}" type="button" data-detail="${item.id}"><span class="stat-icon ${tone(item.type)}">${icon(modules[state.module].icon, 17)}</span><span><strong>${text(item.title)}</strong><small>${text(item.subtitle)}</small></span>${item.amount ? `<strong class="numeric">${money.format(item.amount)}</strong>` : ''}${badge(item.type)}${icon('right', 15)}</button>`).join('');
}

function renderModule() {
  const module = modules[state.module];
  const view = (module.views.includes(saved.views?.[state.module]) && saved.views[state.module]) || module.views[0];
  return `<div class="workspace-body module-body">
    <div class="module-heading"><div><p class="eyebrow">${module.title}</p><h1>${navItems()[state.filter]}</h1></div>
      ${state.role === 'student' && navItems()[state.filter] === 'Phản hồi học viên' ? '<button class="primary" type="button" data-action="feedback">Gửi phản hồi</button>' : ''}
    </div>
    <div class="module-toolbar"><label class="field-search">${icon('search', 17)}<span class="sr-only">Lọc danh sách</span><input id="module-search" placeholder="Tìm trong danh sách" value="${text(state.query)}"></label>
      <div class="segmented" aria-label="Kiểu hiển thị">${module.views.map((item) => `<button type="button" aria-label="${viewLabels[item]}" title="${viewLabels[item]}" aria-pressed="${view === item}" class="${view === item ? 'active' : ''}" data-view="${item}">${icon(item, 16)}</button>`).join('')}</div>
    </div>
    <div id="module-results" class="${view === 'board' ? '' : 'card'}" data-current-view="${view}">${renderRows(visibleRows(), view)}</div>
  </div>`;
}

function dateRange(start, count) {
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12);
}

function calendarEvents() {
  const kind = ['','Lớp học', 'Học thử', 'Coaching', 'Workshop'][state.filter];
  return allowedSessions().filter((item) => !kind || item.type === kind);
}

function eventChip(item) {
  return `<button type="button" class="event-chip ${tone(item.type)}" data-detail="${item.id}" title="${text(item.title)}"><strong>${item.time}</strong> ${text(item.title)}</button>`;
}

function renderDateGrid(days, anchor) {
  const events = calendarEvents();
  return `<div class="month-grid">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((label) => `<div class="calendar-label">${label}</div>`).join('')}
    ${days.map((day) => {
      const key = dateKey(day);
      const entries = events.filter((item) => item.date === key);
      return `<div class="month-cell ${day.getMonth() !== anchor.getMonth() && state.calendarMode === 'Month' ? 'outside' : ''}"><button type="button" class="date-number ${key === today ? 'current' : ''}" aria-label="${text(longDate(key))}" data-open-day="${key}">${day.getDate()}</button>
        ${entries.slice(0, 2).map(eventChip).join('')}${entries.length > 2 ? `<button class="text-button" data-open-day="${key}" type="button">+${entries.length - 2} buổi</button>` : ''}</div>`;
    }).join('')}</div>`;
}

function renderYear(anchor) {
  const events = new Set(calendarEvents().map((item) => item.date));
  return `<div class="year-grid">${Array.from({ length: 12 }, (_, month) => {
    const first = new Date(anchor.getFullYear(), month, 1, 12);
    return `<section class="year-month"><button type="button" class="text-button" data-open-month="${dateKey(first)}">Tháng ${month + 1}</button><div>
      ${dateRange(weekStart(first), 42).map((day) => {
        const key = dateKey(day);
        return day.getMonth() === month ? `<button type="button" data-open-day="${key}" aria-label="${text(longDate(key))}" class="${events.has(key) ? 'with-events' : ''} ${key === today ? 'current' : ''}">${day.getDate()}</button>` : '<span></span>';
      }).join('')}</div></section>`;
  }).join('')}</div>`;
}

function minuteOfDay(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function renderTimeGrid(days) {
  const events = calendarEvents();
  const startHour = 15;
  const hours = Array.from({ length: 7 }, (_, index) => startHour + index);
  const position = (time) => (minuteOfDay(time) - startHour * 60) * 0.95;
  return `<div class="hourly-scroll"><div class="hourly" style="--days:${days.length}">
    <div class="calendar-label">GMT+7</div>
    ${days.map((day) => `<div class="calendar-label ${dateKey(day) === today ? 'is-today' : ''}">${text(displayDate(day, { weekday: 'short' }))} ${shortDate(day)}</div>`).join('')}
    <div class="hour-labels">${hours.map((hour) => `<div>${hour}:00</div>`).join('')}</div>
    ${days.map((day) => {
      const items = events.filter((item) => item.date === dateKey(day)).sort((a, b) => a.time.localeCompare(b.time));
      const groups = [];
      for (const item of items) {
        const group = groups.at(-1);
        if (group && item.time < group.end) {
          group.items.push(item);
          if (item.end > group.end) group.end = item.end;
        } else {
          groups.push({ end: item.end, items: [item] });
        }
      }
      return `<div class="hour-column">${groups.map((group) => group.items.map((item, index) => `<button type="button" class="time-event ${tone(item.type)}" data-detail="${item.id}" style="--top:${position(item.time)}px;--height:${position(item.end) - position(item.time)}px;--left:${index * 100 / group.items.length}%;--width:${100 / group.items.length}%"><small>${item.time} – ${item.end}</small><strong>${text(item.title)}</strong></button>`).join('')).join('')}</div>`;
    }).join('')}</div></div>`;
}

function setCalendarMode(mode) {
  state.calendarMode = mode;
  persist({ calendarMode: mode });
}

function shiftCalendar(direction) {
  const anchor = parseDate(state.date);
  const mode = state.calendarMode;
  if (mode === 'Year' || mode === 'Month') {
    const month = monthStart(anchor);
    month.setMonth(month.getMonth() + direction * (mode === 'Year' ? 12 : 1));
    state.date = dateKey(month);
  } else {
    const days = { Day: 1, Week: 7, Agenda: 7, 'Multi-Day': 3, 'Multi-Week': 14 };
    state.date = dateKey(addDays(anchor, direction * days[mode]));
  }
}

function renderCalendar() {
  const anchor = parseDate(state.date);
  const mode = state.calendarMode;
  const days = {
    Week: () => dateRange(weekStart(anchor), 7),
    Day: () => [anchor],
    Agenda: () => dateRange(anchor, 7),
    'Multi-Day': () => dateRange(anchor, 3),
    'Multi-Week': () => dateRange(weekStart(anchor), 14)
  }[mode]?.();
  let heading = 'Tháng ' + (anchor.getMonth() + 1) + ', ' + anchor.getFullYear();
  let content;
  if (mode === 'Year') {
    heading = 'Năm ' + anchor.getFullYear();
    content = renderYear(anchor);
  } else if (mode === 'Month') {
    content = renderDateGrid(dateRange(weekStart(monthStart(anchor)), 42), anchor);
  } else if (mode === 'Multi-Week') {
    content = renderDateGrid(days, anchor);
  } else if (mode === 'Agenda') {
    const entries = days.map((day) => ({ day, sessions: calendarEvents().filter((item) => item.date === dateKey(day)) })).filter((entry) => entry.sessions.length);
    content = entries.length ? entries.map(({ day, sessions }) => `<section class="agenda-day"><h2>${text(longDate(day))}</h2>${scheduleRows(sessions)}</section>`).join('') : empty('Chưa có lịch', 'Chọn ngày hoặc bộ lọc khác.', 'calendar');
  } else {
    content = renderTimeGrid(days);
  }
  return `<div class="workspace-body calendar-body"><div class="module-heading"><div><p class="eyebrow">${navItems()[state.filter]}</p><h1>${heading}</h1></div></div>
    <div class="calendar-toolbar"><div class="date-controls">${button('left', 'Khoảng thời gian trước', 'data-calendar-shift="-1"')}<button type="button" class="small-button" data-action="calendar-today">Hôm nay</button>${button('right', 'Khoảng thời gian sau', 'data-calendar-shift="1"')}
      <label class="anchor-picker"><span class="sr-only">Chọn ngày</span><input id="calendar-date" type="date" value="${state.date}"></label></div>
      <div class="segmented calendar-modes" aria-label="Chế độ lịch">${calendarModes.map((item) => `<button type="button" class="${mode === item ? 'active' : ''}" aria-pressed="${mode === item}" data-mode="${item}">${item}</button>`).join('')}</div>
    </div><div class="card calendar-card">${content}</div>
  </div>`;
}

function renderSettings() {
  const role = roles[state.role];
  const label = navItems()[state.filter];
  let content = `<div class="settings-profile">${avatar(role.initials)}<div><strong>${role.name}</strong><p>${role.email}</p></div>${badge(role.title, 'blue')}</div><button class="secondary" type="button" data-action="account">Đổi tài khoản demo</button>`;
  if (label === 'Giao diện') {
    content = `<label class="settings-row"><span><strong>Chủ đề</strong><small>Áp dụng trên trình duyệt này</small></span><select id="theme">${[['light', 'Sáng'], ['dark', 'Tối'], ['system', 'Theo thiết bị']].map(([value, name]) => `<option value="${value}" ${(saved.theme || 'light') === value ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`;
  } else if (label === 'Quản trị tài khoản') {
    content = `<div class="settings-profile"><div><strong>Tài khoản minh họa</strong><p>Danh sách vai trò trong bản frontend.</p></div></div>${Object.values(roles).map((item) => `<div class="settings-row"><span><strong>${item.name}</strong><small>${item.email}</small></span>${badge(item.title, 'blue')}</div>`).join('')}`;
  }
  return `<div class="workspace-body module-body"><h1>${label}</h1><div class="card settings-card">${content}</div></div>`;
}

function currentDetail() {
  const candidate = state.detail || (state.module === 'overview' && !state.filter && allowedSessions()[0]?.id);
  const session = allowedSessions().find((item) => item.id === candidate);
  return session || (modules[state.module].views && getRows(state.module).find((item) => item.id === candidate));
}

function sessionRoster(item) {
  if (item.id === 's1') return roster;
  if (item.id === 's3') return ['Nguyễn Minh Khôi'];
  if (item.id === 's5') return [roster[0]];
  return Array.from({ length: item.count }, (_, index) => 'Học viên ' + (index + 1));
}

function detailInfo(symbol, label, value) {
  return `<div class="detail-value">${icon(symbol, 17)}<span>${label}</span><strong>${text(value)}</strong></div>`;
}

function renderSessionDetail(item) {
  const savedSession = saved.sessions?.[item.id];
  const count = attendanceCount(item);
  const tabs = canRecordSession(item) ? ['Thông tin', 'Điểm danh', 'Ghi chú'] : ['Thông tin'];
  let content = `<div class="detail-metadata">
    ${detailInfo('calendar', 'Ngày', longDate(item.date))}
    ${detailInfo('clock', 'Thời gian', item.time + ' – ' + item.end)}
    ${detailInfo('user', 'Giáo viên', item.teacher)}
    ${detailInfo('pin', 'Địa điểm', item.room)}
    ${detailInfo('users', 'Sĩ số', item.count + ' học viên')}
    </div><section class="detail-section"><h3>Nội dung buổi học</h3><p>${text(item.subtitle)}</p></section>
    ${canRecordSession(item) ? `<section class="detail-section"><h3>Điểm danh</h3><div class="attendance-summary"><span class="stat-icon ${count === item.count ? 'green' : 'amber'}">${icon('tasks', 17)}</span><div><strong>${count ? sessionStatus(item) : 'Chưa điểm danh'}</strong><small>${count}/${item.count} học viên đã ghi nhận</small></div></div></section>` : ''}`;
  if (state.detailTab === 'Điểm danh' && tabs.includes('Điểm danh')) {
    content = `<section class="detail-section"><h3>Danh sách điểm danh</h3>${sessionRoster(item).map((name) => `<div class="roster-row"><span>${text(name)}</span><small>${text(savedSession?.attendance[name] || attendanceOptions[0])}</small></div>`).join('')}</section>`;
  } else if (state.detailTab === 'Ghi chú' && tabs.includes('Ghi chú')) {
    content = `<section class="detail-section"><h3>Ghi chú của giáo viên</h3><p>${text(savedSession?.note || 'Chưa có ghi chú cho buổi học này.')}</p></section>`;
  }
  return `<div class="detail-content">
    <div class="detail-title"><span class="detail-mark ${tone(item.type)}">${icon('book', 21)}</span><div><span class="eyebrow">${text(item.type)}</span><h2>${text(item.title)}</h2></div></div>
    <div class="detail-status">${badge(sessionStatus(item))}</div>
    <div class="detail-tabs" aria-label="Thông tin buổi học">${tabs.map((label) => `<button type="button" data-detail-tab="${label}" class="${state.detailTab === label ? 'active' : ''}" aria-pressed="${state.detailTab === label}">${label}</button>`).join('')}</div>
    ${content}</div>
    ${canRecordSession(item) ? `<div class="detail-footer"><button type="button" class="primary" data-attendance="${item.id}">${icon('tasks', 17)} ${count ? 'Cập nhật điểm danh' : 'Điểm danh'}</button>${button('note', 'Ghi chú buổi học', 'data-note="' + item.id + '"')}</div>` : ''}`;
}

function renderRecordDetail(item) {
  const session = allowedSessions().find((row) => row.id === item.session);
  return `<div class="detail-content">
    <div class="detail-title"><span class="detail-mark ${tone(item.type)}">${icon(modules[state.module].icon, 21)}</span><div><span class="eyebrow">${modules[state.module].title}</span><h2>${text(item.title)}</h2></div></div>
    <div class="detail-status">${badge(item.type)}</div>
    <section class="detail-section"><h3>Thông tin</h3><p>${text(item.subtitle)}</p>${item.note ? `<p class="record-note">${text(item.note)}</p>` : ''}${item.amount ? `<p class="numeric"><strong>${money.format(item.amount)}</strong></p>` : ''}</section>
    ${session ? `<button type="button" class="secondary" data-detail="${session.id}">${icon('calendar', 17)} Xem buổi học</button>` : ''}
    ${session && state.module === 'classes' ? `<section class="detail-section class-roster"><h3>Danh sách lớp</h3>${sessionRoster(session).map((name) => `<div class="roster-row"><span>${text(name)}</span></div>`).join('')}</section>` : ''}
    ${state.module === 'tasks' && !session && item.type === 'Cần xử lý' ? `<button type="button" class="primary" data-complete-task="${item.id}">${icon('check', 17)} Hoàn tất công việc</button>` : ''}
  </div>`;
}

function renderDetail(item) {
  const isSession = !!item.date;
  return `<aside class="detail-panel ${state.mobileDetail ? 'mobile-open' : ''}" aria-label="${isSession ? 'Chi tiết buổi học' : 'Chi tiết hồ sơ'}">
    <header class="detail-header"><span>${icon(isSession ? 'calendar' : 'note', 17)} ${isSession ? 'Chi tiết buổi học' : 'Chi tiết hồ sơ'}</span>${button('close', 'Đóng chi tiết', 'data-action="close-detail"')}</header>
    <div class="detail-body">${isSession ? renderSessionDetail(item) : renderRecordDetail(item)}</div>
  </aside>`;
}

function render() {
  document.documentElement.dataset.theme = saved.theme || 'light';
  document.title = 'Hoper Hub — ' + modules[state.module].title;
  const detail = currentDetail();
  const scroll = document.querySelector('.workspace');
  const preserveScroll = scroll && scroll.dataset.module === state.module;
  const position = preserveScroll ? scroll.scrollTop : 0;
  app.innerHTML = `<div class="shell ${state.collapsed ? 'side-collapsed' : ''}">
    ${renderRail()}${renderSidebar()}<div class="main-area">${renderHeader()}<div class="work-area"><main id="workspace" class="workspace" data-module="${state.module}" tabindex="-1">
      ${state.module === 'overview' ? renderOverview() : state.module === 'calendar' ? renderCalendar() : state.module === 'settings' ? renderSettings() : renderModule()}
    </main>${detail ? renderDetail(detail) : ''}</div></div>
  </div>`;
  document.querySelector('.workspace').scrollTop = position;
}

function openDialog(title, content) {
  dialog.innerHTML = `<div class="dialog-header"><h2 id="dialog-title">${title}</h2>${button('close', 'Đóng hộp thoại', 'data-action="close-dialog"')}</div>${content}`;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[autofocus]')?.focus();
}

function accountDialog() {
  openDialog('Đăng nhập bằng email', `<form class="dialog-content" id="account-form">
    <p class="muted">Dùng email mẫu để xem workspace theo từng vai trò.</p>
    <label>Email<input name="email" type="email" value="${roles[state.role].email}" required autofocus></label>
    <div class="role-grid">${Object.entries(roles).map(([key, role]) => `<button type="button" class="role-option ${state.role === key ? 'active' : ''}" data-email="${role.email}">${avatar(role.initials)}<span><strong>${role.name}</strong><small>${role.title}</small></span></button>`).join('')}</div>
    <p class="form-error" id="email-error" role="alert" hidden></p>
    <div class="dialog-actions"><button type="button" class="secondary" data-action="close-dialog">Hủy</button><button class="primary" type="submit">Vào workspace</button></div>
  </form>`);
}

function searchResults(query) {
  const term = query.trim().toLocaleLowerCase('vi');
  const items = [
    ...allowedModules().map((key) => ({ module: key, title: modules[key].title, icon: modules[key].icon })),
    ...allowedSessions().map((item) => ({ module: 'calendar', id: item.id, title: item.title, icon: 'calendar' })),
    ...allowedModules().filter((key) => modules[key].views).flatMap((key) => getRows(key).map((item) => ({ module: key, id: item.id, title: item.title, icon: modules[key].icon, filter: key === 'academic' && fullAccess.includes(state.role) ? Math.max(0, modules.academic.items.indexOf(item.type)) : 0 })))
  ];
  const matches = items.filter((item) => item.title.toLocaleLowerCase('vi').includes(term)).slice(0, 10);
  return matches.length ? matches.map((item) => `<button class="search-result" type="button" data-search-module="${item.module}" data-search-id="${text(item.id || '')}" data-search-filter="${item.filter || 0}">${icon(item.icon, 17)}<span>${text(item.title)}</span>${icon('right', 14)}</button>`).join('') :
    empty('Không tìm thấy kết quả', 'Thử nhập tên lớp, học viên hoặc khu vực.');
}

function searchDialog() {
  openDialog('Tìm kiếm Hoper Hub', `<div class="dialog-content"><label class="field-search">${icon('search', 17)}<span class="sr-only">Từ khóa</span><input id="global-search" placeholder="Tìm lớp, học viên hoặc khu vực" autofocus></label><div id="search-results">${searchResults('')}</div></div>`);
}

function sessionDialog(item, kind) {
  const isAttendance = kind === 'attendance';
  const previous = saved.sessions?.[item.id];
  openDialog(isAttendance ? 'Điểm danh' : 'Ghi chú buổi học', `<form class="dialog-content" id="session-form" data-id="${item.id}" data-kind="${kind}">
    <p class="muted">${text(item.title)} · ${shortDate(item.date)}</p>
    ${isAttendance ? `<div class="attendance-form">${sessionRoster(item).map((name, index) => `<label class="roster-row"><strong>${text(name)}</strong><select name="attendance-${index}">${attendanceOptions.map((option) => `<option ${previous?.attendance[name] === option ? 'selected' : ''}>${option}</option>`).join('')}</select></label>`).join('')}</div>` :
      `<label>Nội dung đã dạy và bước tiếp theo<textarea name="note" rows="5" maxlength="1200" placeholder="Gợi ý: nội dung đã dạy, học viên cần hỗ trợ, việc cần làm ở buổi sau." autofocus>${text(previous?.note)}</textarea></label>`}
    <div class="dialog-actions"><button type="button" class="secondary" data-action="close-dialog">Hủy</button><button class="primary" type="submit">${isAttendance ? 'Lưu điểm danh' : 'Lưu ghi chú'}</button></div>
  </form>`);
}

function feedbackDialog() {
  openDialog('Gửi phản hồi học tập', `<form class="dialog-content" id="feedback-form">
    <p class="muted">Phản hồi được chuyển đến đội ngũ học thuật trong bản demo.</p>
    <label>Tuần này em thấy mình làm được gì?<textarea name="achievement" rows="3" maxlength="700" required autofocus></textarea></label>
    <label>Em muốn được giúp thêm ở phần nào?<textarea name="help" rows="3" maxlength="700" required></textarea></label>
    <div class="dialog-actions"><button type="button" class="secondary" data-action="close-dialog">Hủy</button><button class="primary" type="submit">Gửi phản hồi</button></div>
  </form>`);
}

const actions = {
  sidebar() { state.collapsed = !state.collapsed; render(); },
  account: accountDialog,
  search: searchDialog,
  notifications() {
    const pending = pendingSessions();
    openDialog('Thông báo', `<div class="dialog-content">${pending.length ? scheduleRows(pending) : empty('Chưa có thông báo', 'Những việc cần ghi nhận sẽ xuất hiện tại đây.', 'bell')}</div>`);
  },
  today() { state.day = today; render(); },
  'calendar-today'() { state.date = today; render(); },
  'close-detail'() { route(state.module, '-', state.filter, false); },
  'close-dialog'() { dialog.close(); },
  feedback: feedbackDialog
};

document.addEventListener('click', (event) => {
  const target = event.target.closest('button');
  if (!target) return;
  const data = target.dataset;
  if (data.action) {
    actions[data.action]?.();
  } else if (data.module && allowedModules().includes(data.module)) {
    route(data.module, '', Number(data.startFilter || 0), false);
  } else if (data.filter !== undefined) {
    state.query = '';
    route(state.module, '', Number(data.filter), false);
  } else if (data.detail) {
    if (dialog.open) dialog.close();
    route(state.module, data.detail);
  } else if (data.detailTab) {
    state.detailTab = data.detailTab;
    render();
    app.querySelector(`[data-detail-tab="${data.detailTab}"]`)?.focus();
  } else if (data.week) {
    state.day = dateKey(addDays(parseDate(state.day), Number(data.week)));
    render();
  } else if (data.day) {
    state.day = data.day;
    render();
  } else if (data.view) {
    if (persist({ views: { ...saved.views, [state.module]: data.view } })) render();
  } else if (data.calendarShift) {
    shiftCalendar(Number(data.calendarShift));
    render();
  } else if (data.mode || data.openDay || data.openMonth) {
    if (data.openDay || data.openMonth) state.date = data.openDay || data.openMonth;
    setCalendarMode(data.mode || (data.openDay ? 'Day' : 'Month'));
    render();
  } else if (data.email) {
    const email = document.querySelector('#account-form [name="email"]');
    email.value = data.email;
    email.focus();
    dialog.querySelectorAll('.role-option').forEach((option) => option.classList.toggle('active', option === target));
  } else if (data.searchModule) {
    dialog.close();
    route(data.searchModule, data.searchId, Number(data.searchFilter));
  } else if (data.attendance || data.note) {
    const item = allowedSessions().find((session) => session.id === (data.attendance || data.note));
    if (item && canRecordSession(item)) sessionDialog(item, data.attendance ? 'attendance' : 'note');
  } else if (data.completeTask) {
    if (persist({ tasks: { ...saved.tasks, [data.completeTask]: true } })) {
      render();
      notify('Đã hoàn tất công việc.');
    }
  }
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'module-search') {
    state.query = event.target.value;
    const results = document.querySelector('#module-results');
    results.innerHTML = renderRows(visibleRows(), results.dataset.currentView);
  } else if (event.target.id === 'global-search') {
    document.querySelector('#search-results').innerHTML = searchResults(event.target.value);
  }
});

document.addEventListener('change', (event) => {
  const { id, value } = event.target;
  if (id === 'schedule-filter') state.scheduleFilter = value;
  else if (id === 'calendar-date' && value) state.date = value;
  else if (id === 'theme') persist({ theme: value });
  else return;
  render();
  document.getElementById(id)?.focus();
});

document.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const values = new FormData(form);
  if (form.id === 'account-form') {
    const email = String(values.get('email')).trim().toLowerCase();
    const match = Object.entries(roles).find(([, role]) => role.email === email);
    if (!match) {
      const error = document.querySelector('#email-error');
      error.textContent = 'Chọn một tài khoản minh họa bên trên hoặc nhập đúng email mẫu.';
      error.hidden = false;
      form.elements.email.focus();
      return;
    }
    if (!persist({ role: match[0] })) return;
    state.role = match[0];
    state.day = today;
    state.scheduleFilter = 'all';
    state.query = '';
    dialog.close();
    route('overview', '', 0, false);
    notify('Đã mở workspace của ' + match[1].name + '.');
  } else if (form.id === 'session-form') {
    const item = allowedSessions().find((session) => session.id === form.dataset.id);
    if (!item || !canRecordSession(item)) return;
    const previous = saved.sessions?.[item.id] || { attendance: {}, note: '' };
    const isAttendance = form.dataset.kind === 'attendance';
    const entry = isAttendance ? { ...previous, attendance: Object.fromEntries(sessionRoster(item).map((name, index) => [name, values.get('attendance-' + index)])) } :
      { ...previous, note: String(values.get('note')).trim() };
    if (!persist({ sessions: { ...saved.sessions, [item.id]: entry } })) return;
    dialog.close();
    render();
    notify(isAttendance ? 'Đã lưu điểm danh.' : 'Đã lưu ghi chú.');
  } else if (form.id === 'feedback-form' && state.role === 'student') {
    const achievement = String(values.get('achievement')).trim();
    const help = String(values.get('help')).trim();
    if (!achievement || !help) return;
    const entries = saved.feedback || [];
    const feedback = { id: 'feedback-' + Date.now(), title: 'Phản hồi của Minh Anh', subtitle: shortDate(today), note: 'Em đã làm được: ' + achievement + '\nEm muốn được giúp thêm: ' + help };
    if (!persist({ feedback: [...entries, feedback] })) return;
    dialog.close();
    render();
    notify('Đã lưu phản hồi.');
  }
});

document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchDialog();
  }
  if (event.key === 'Escape' && !dialog.open && (state.detail || state.mobileDetail)) actions['close-detail']();
});

window.addEventListener('hashchange', () => {
  readRoute();
  render();
  if (state.mobileDetail && matchMedia('(max-width: 850px)').matches) {
    document.querySelector('.detail-panel .icon-button')?.focus();
  }
});

if (location.hash.includes('detail=')) nextMobileDetail = true;
readRoute();
render();
