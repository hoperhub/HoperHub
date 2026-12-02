import { id, token, hash, now, today, roles, programs, passwordHash, verifyPassword, filterRows, someRow, mapRows } from './db.js';
import { registerGrowth } from './growth.js';
import { registerScale } from './scale.js';

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}

const auth = 'authenticated';
const publicAccess = 'public';
const admissions = ['ceo', 'admissions'];
const academic = ['ceo', 'academic'];
const teaching = [...academic, 'teacher'];
const finance = ['ceo', 'finance'];
const directory = [...new Set([...admissions, ...academic])];
const admin = ['admin'];
const dayMs = 86400000;
const anonymousPassword = passwordHash(token());
const fail = (status, code, message) => { throw new HttpError(status, code, message); };
const bad = (message = 'Dữ liệu không hợp lệ.') => fail(400, 'INVALID_INPUT', message);
const denied = () => fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
const conflict = (message, code = 'CONFLICT') => fail(409, code, message);
const found = row => row || fail(404, 'NOT_FOUND', 'Không tìm thấy hồ sơ.');
const reply = (body, status = 200) => ({ status, body });
const has = (list, role) => list.includes(role);
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const vnTime = iso => new Date(Date.parse(iso) + 7 * 3600000).toISOString().slice(0, 16);

function str(value, label, max = 120, optional = false) {
  if (optional && (value == null || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) bad('Kiểm tra trường ' + label + '.');
  return value.trim();
}

function option(value, options, label) {
  if (!options.includes(value)) bad('Kiểm tra trường ' + label + '.');
  return value;
}

function number(value, min, max, label) {
  if (!Number.isSafeInteger(value) || value < min || value > max) bad('Kiểm tra trường ' + label + '.');
  return value;
}

function email(value) {
  const result = str(value, 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) bad('Địa chỉ email không hợp lệ.');
  return result;
}

function date(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) bad('Ngày phải theo định dạng YYYY-MM-DD.');
  const parsed = new Date(value);
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== value) bad('Ngày không hợp lệ.');
  return value;
}

function time(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) bad('Nhập ngày và giờ Việt Nam.');
  date(value.slice(0, 10));
  return new Date(value + '+07:00').toISOString();
}

function windowFrom(body) {
  const starts = time(body.starts);
  const ends = time(body.ends);
  if (ends <= starts || Date.parse(ends) - Date.parse(starts) > 12 * 3600000) bad('Giờ kết thúc phải sau giờ bắt đầu và trong vòng 12 tiếng.');
  return [starts, ends];
}

function shiftDays(value, days) {
  return new Date(Date.parse(value) + days * dayMs).toISOString();
}

async function readBody(req, limit = 32000) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') bad('Yêu cầu phải gửi JSON.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) {
      // Drain without retaining additional bytes so the client can receive the error.
      continue;
    }
    chunks.push(chunk);
  }
  if (size > limit) fail(413, 'BODY_LIMIT', 'Yêu cầu quá lớn.');
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { bad('JSON không hợp lệ.'); }
  if (!body || Array.isArray(body) || typeof body !== 'object') bad();
  return body;
}

export function createApi(store, { secure, origin, demo }) {
  const { run, get, all, transaction } = store;
  const routes = [];
  const limits = new Map();
  const route = (method, path, access, handle, options = {}) => routes.push({
    method, path, match: new RegExp('^/api/v1' + path.replaceAll(/:[a-z]+/g, '([^/]+)') + '$'), access, handle, ...options
  });
  const audit = async (user, action, target) => await run('INSERT INTO audit(actor,action,target,at) VALUES (?,?,?,?)', user?.id ?? null, action, target, now());
  const record = async (table, target) => found(await get('SELECT * FROM ' + table + ' WHERE id=?', target));
  const activity = async (user, lead, kind, note = '') => await run('INSERT INTO activities VALUES (?,?,?,?,?,?)', id(), lead, user.id, kind, note, now());
  const userView = ({ id, name, email, role, state }) => ({ id, name, email, role, state });
  const local = value => ({ ...value, starts: vnTime(value.starts), ends: vnTime(value.ends) });
  const lessonScope = async (user, lesson) => {
    if (user.role === 'teacher' && (await lessonTeacher(lesson))?.user_id !== user.id) denied();
  };

  function rate(key, count, duration) {
    const current = Date.now();
    for (const [entry, value] of limits) if (value.until <= current) limits.delete(entry);
    const bucket = limits.get(key) || { uses: 0, until: current + duration };
    if (bucket.uses >= count || limits.size >= 10000 && !limits.has(key)) fail(429, 'RATE_LIMIT', 'Quá nhiều yêu cầu. Vui lòng thử lại sau.');
    bucket.uses++;
    limits.set(key, bucket);
  }

  function cookie(res, value, age) {
    res.setHeader('Set-Cookie', 'hoper_session=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + (secure ? '; Secure' : ''));
  }

  async function issueInvitation(user, target) {
    const secret = token();
    await run('DELETE FROM invites WHERE user_id=?', target);
    await run('INSERT INTO invites VALUES (?,?,?)', hash(secret), target, Date.now() + 2 * dayMs);
    await audit(user, 'user.invited', target);
    return '/invite#' + secret;
  }

  async function repeat(scope, key, value, create) {
    const checkedKey = str(key, 'mã yêu cầu', 120);
    const fingerprint = hash(JSON.stringify(value));
    const previous = await get('SELECT * FROM requests WHERE scope=? AND request_key=?', scope, checkedKey);
    if (previous) {
      if (previous.fingerprint !== fingerprint) conflict('Mã yêu cầu đã được dùng với dữ liệu khác.');
      return previous.target;
    }
    const target = await create();
    await run('INSERT INTO requests VALUES (?,?,?,?)', scope, checkedKey, fingerprint, target);
    return target;
  }

  function listing(rows, url, search = () => '') {
    const q = normalize(str(url.searchParams.get('q'), 'tìm kiếm', 100, true));
    const matching = q ? rows.filter(row => normalize(search(row)).includes(q)) : rows;
    const readInt = (name, fallback, max) => url.searchParams.has(name)
      ? number(Number(url.searchParams.get(name)), 1, max, name)
      : fallback;
    const page = readInt('page', 1, 100000);
    const limit = readInt('limit', 25, 100);
    return { items: matching.slice((page - 1) * limit, page * limit), total: matching.length, page, limit };
  }

  route('GET', '/public/config', publicAccess, () => ({ programs, demo }));
  route('POST', '/auth/login', publicAccess, async ({ body, res, ip }) => {
    rate('login:' + ip, 40, 15 * 60000);
    const address = email(body.email);
    rate('account:' + address, 10, 15 * 60000);
    const password = str(body.password, 'mật khẩu', 128);
    const user = await get('SELECT * FROM users WHERE email=?', address);
    if (!verifyPassword(password, user?.password || anonymousPassword) || user?.state !== 'active') {
      fail(401, 'LOGIN_FAILED', 'Email hoặc mật khẩu không hợp lệ.');
    }
    const session = token();
    const age = 8 * 3600;
    await run('DELETE FROM login_sessions WHERE expires<=?', Date.now());
    await run('INSERT INTO login_sessions VALUES (?,?,?)', hash(session), user.id, Date.now() + age * 1000);
    await audit(user, 'login', user.id);
    cookie(res, session, age);
    return userView(user);
  });
  route('GET', '/auth/me', auth, ({ user }) => userView(user));
  route('POST', '/auth/logout', auth, async ({ user, session, res }) => {
    await run('DELETE FROM login_sessions WHERE token=?', session);
    cookie(res, '', 0);
    await audit(user, 'logout', user.id);
    return { ok: true };
  });
  route('POST', '/auth/accept-invite', publicAccess, async ({ body, ip }) => {
    rate('invite:' + ip, 25, 15 * 60000);
    const key = hash(str(body.token, 'mã mời', 120));
    const password = str(body.password, 'mật khẩu', 128);
    if (password.length < 12) bad('Mật khẩu cần ít nhất 12 ký tự.');
    const invite = await get("SELECT invites.* FROM invites JOIN users ON user_id=users.id WHERE token=? AND expires>? AND state='invited'", key, Date.now());
    if (!invite) fail(404, 'INVALID_INVITE', 'Lời mời không hợp lệ hoặc đã hết hạn.');
    await run("UPDATE users SET password=?, state='active' WHERE id=?", passwordHash(password), invite.user_id);
    await run('DELETE FROM invites WHERE token=?', key);
    await audit({ id: invite.user_id }, 'invite.accepted', invite.user_id);
    return { ok: true };
  });
  route('GET', '/users', admin, async ({ url }) => listing(await all('SELECT id,email,name,role,state FROM users ORDER BY name'), url, row => row.name + ' ' + row.email));
  route('POST', '/users', admin, async ({ user, body }) => {
    const address = email(body.email);
    const name = str(body.name, 'tên');
    const role = option(body.role, roles, 'vai trò');
    const previous = await get('SELECT * FROM users WHERE email=?', address);
    if (previous && (previous.state !== 'invited' || previous.role !== role || previous.name !== name)) conflict('Email đã được sử dụng.');
    const target = previous?.id ?? id();
    if (!previous) {
      await run("INSERT INTO users VALUES (?,?,?,?,NULL,'invited')", target, address, name, role);
      if (role === 'teacher') await run('INSERT INTO teachers VALUES (?,?,?)', id(), target, name);
    }
    return reply({ user: userView(await record('users', target)), invitePath: await issueInvitation(user, target) }, 201);
  });
  route('PATCH', '/users/:id', admin, async ({ user, body, params: [target] }) => {
    const current = await record('users', target);
    if (target === user.id) denied();
    const role = body.role === undefined ? current.role : option(body.role, roles, 'vai trò');
    if (current.role === 'parent' && role !== 'parent') denied();
    const state = body.state === undefined ? current.state : option(body.state, ['active', 'locked'], 'trạng thái');
    if (state === 'active' && !current.password) conflict('Tài khoản cần nhận lời mời trước.');
    if (role === 'teacher' && !await get('SELECT id FROM teachers WHERE user_id=?', target)) {
      await run('INSERT INTO teachers VALUES (?,?,?)', id(), target, current.name);
    }
    await run('UPDATE users SET role=?, state=? WHERE id=?', role, state, target);
    await run('DELETE FROM login_sessions WHERE user_id=?', target);
    await audit(user, 'user.updated', target);
    return userView(await record('users', target));
  });
  route('GET', '/audit', admin, async ({ url }) => listing(await all('SELECT * FROM audit ORDER BY id DESC'), url, row => row.action + ' ' + row.target));
  route('GET', '/operators', admissions, async () => ({ items: await all("SELECT id,name FROM users WHERE state='active' AND role IN ('ceo','admissions') ORDER BY name") }));

  route('POST', '/public/trial-requests', publicAccess, async ({ body, req, ip }) => {
    rate('public:' + ip, 35, 3600000);
    if (body.website) bad();
    const contact = str(body.contact, 'người liên hệ');
    const learner = str(body.learner, 'học viên');
    const channel = str(body.channel, 'điện thoại hoặc email', 254);
    const phone = channel.replace(/[ ().-]/g, '');
    if (!/^(?:\+84|0)\d{9}$/.test(phone) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(channel)) bad('Nhập số điện thoại Việt Nam hoặc email hợp lệ.');
    const canonical = /^(?:\+84|0)\d{9}$/.test(phone) ? phone.replace(/^\+84/, '0') : normalize(channel);
    const program = option(body.program, programs, 'chương trình');
    const availability = str(body.availability, 'thời gian phù hợp', 240, true);
    const source = str(body.source, 'nguồn đăng ký', 100, true) || 'website';
    const duplicateKey = hash(JSON.stringify([normalize(learner), canonical, program]));
    const reference = await repeat('trial-request', req.headers['idempotency-key'], [contact, learner, canonical, program, availability, source], async () => {
      const existing = await get('SELECT id FROM leads WHERE fingerprint=? AND created>=? ORDER BY created DESC LIMIT 1', duplicateKey, shiftDays(now(), -7));
      if (existing) return existing.id;
      const target = id();
      await run('INSERT INTO leads(id,contact,channel,learner,program,availability,source,created,fingerprint) VALUES (?,?,?,?,?,?,?,?,?)',
        target, contact, channel, learner, program, availability, source, now(), duplicateKey);
      await audit(null, 'lead.received', target);
      return target;
    });
    return reply({ reference }, 201);
  });
  const leadStates = ['new', 'consulting', 'trial_scheduled', 'trial_done', 'enrolled', 'closed'];
  route('GET', '/leads', admissions, async ({ url }) => {
    const status = url.searchParams.get('status');
    if (status) option(status, leadStates, 'trạng thái');
    const rows = await all('SELECT id,contact,channel,learner,program,source,created,status,assigned FROM leads ORDER BY created DESC');
    return listing(rows.filter(row => !status || row.status === status), url, row => [row.learner, row.contact, row.channel, row.source].join(' '));
  });
  route('GET', '/leads/:id', admissions, async ({ params: [target] }) => {
    const { fingerprint, ...lead } = await record('leads', target);
    return { ...lead, activities: await all('SELECT a.*, u.name AS actor_name FROM activities a JOIN users u ON u.id=a.actor WHERE lead_id=? ORDER BY at DESC, a.ordinal DESC', target),
      trials: (await all('SELECT id,starts,ends,status,outcome FROM trials WHERE lead_id=? ORDER BY starts', target)).map(local),
      enrollment: await get('SELECT * FROM enrollments WHERE lead_id=?', target) || null };
  });
  route('PATCH', '/leads/:id', admissions, async ({ user, body, params: [target] }) => {
    const lead = await record('leads', target);
    if (['enrolled','closed'].includes(lead.status)) conflict('Hồ sơ đã kết thúc.');
    const assigned = body.assigned === undefined ? lead.assigned : str(body.assigned, 'người phụ trách');
    if (assigned && !await get("SELECT id FROM users WHERE id=? AND role IN ('ceo','admissions') AND state='active'", assigned)) bad('Người phụ trách không khả dụng.');
    const note = str(body.note, 'ghi chú tư vấn', 1000, true);
    const close = body.close === true;
    if (close && lead.status === 'trial_scheduled') conflict('Hủy lịch thử trước khi đóng hồ sơ.');
    if (close && !note) bad('Nhập lý do đóng hồ sơ.');
    if (assigned !== lead.assigned) await activity(user, target, 'assigned', (await record('users', assigned)).name);
    if (note) await activity(user, target, close ? 'closed' : 'consultation', note);
    const status = close ? 'closed' : lead.status === 'new' && (note || assigned) ? 'consulting' : lead.status;
    await run('UPDATE leads SET assigned=?, status=? WHERE id=?', assigned, status, target);
    await audit(user, 'lead.updated', target);
    return { id: target, status };
  });

  async function assignment(classId, dateValue) {
    return await get(`SELECT t.* FROM assignments a JOIN teachers t ON a.teacher_id=t.id
      WHERE class_id=? AND starts<=? AND (ends IS NULL OR ends>?) ORDER BY starts DESC LIMIT 1`, classId, dateValue, dateValue);
  }

  async function lessonTeacher(session) {
    return session.substitute ? await record('teachers', session.substitute) : await assignment(session.class_id, vnTime(session.starts).slice(0, 10));
  }

  async function calendarConflict({ starts, ends, teacher, classId, trial, session, coaching, student }) {
    if (teacher || classId) {
      const overlappingCoaching = await all(`SELECT teacher_id,student_id FROM coaching_sessions
        WHERE state='scheduled' AND starts<? AND ends>? AND id<>?`, ends, starts, coaching || '');
      if (overlappingCoaching.some(row => row.teacher_id === teacher)) {
        conflict('Giáo viên đã có lịch coaching trùng giờ.', 'SCHEDULE_CONFLICT');
      }
      if (classId && overlappingCoaching.length) {
        const members = new Set((await roster(classId, vnTime(starts).slice(0, 10))).map(row => row.id));
        if (overlappingCoaching.some(row => members.has(row.student_id))) {
          conflict('Học viên trong lớp có lịch coaching trùng giờ.', 'SCHEDULE_CONFLICT');
        }
      }
    }
    if (teacher && await get(`SELECT id FROM trials WHERE teacher_id=? AND status='scheduled'
      AND starts<? AND ends>? AND id<>?`, teacher, ends, starts, trial || '')) conflict('Giáo viên đã có lịch học thử trùng giờ.', 'SCHEDULE_CONFLICT');
    const overlap = await all("SELECT * FROM class_sessions WHERE status<>'cancelled' AND starts<? AND ends>? AND id<>?", ends, starts, session || '');
    if (await someRow(overlap, async row => row.class_id === classId || teacher && (await lessonTeacher(row))?.id === teacher)) {
      conflict('Lớp hoặc giáo viên đã có buổi học trùng giờ.', 'SCHEDULE_CONFLICT');
    }
    if (student && await someRow(overlap, async row => (await roster(row.class_id, vnTime(row.starts).slice(0, 10))).some(member => member.id === student))) {
      conflict('Học viên đã có buổi học trùng giờ coaching.', 'SCHEDULE_CONFLICT');
    }
  }

  async function activeTeacher(target) {
    return found(await get("SELECT t.* FROM teachers t JOIN users u ON t.user_id=u.id WHERE t.id=? AND u.role='teacher' AND u.state='active'", target));
  }

  function trialView(row, user) {
    const recordView = local(row);
    if (user.role === 'teacher') {
      const { contact, channel, source, lead_id, ...safe } = recordView;
      return safe;
    }
    return recordView;
  }

  route('GET', '/trials', [...new Set([...admissions, ...teaching])], async ({ user, url }) => {
    const rows = await all(`SELECT t.*, l.learner, l.program, te.name AS teacher, te.user_id FROM trials t
      JOIN leads l ON l.id=t.lead_id JOIN teachers te ON te.id=t.teacher_id ORDER BY starts DESC`);
    return listing(rows.filter(row => user.role !== 'teacher' || row.user_id === user.id).map(row => {
      const { user_id, ...view } = row;
      return trialView(view, user);
    }), url, row => row.learner + ' ' + row.teacher);
  });
  route('GET', '/trials/:id', [...new Set([...admissions, ...teaching])], async ({ user, params: [target] }) => {
    const trial = await record('trials', target);
    const teacher = await record('teachers', trial.teacher_id);
    if (user.role === 'teacher' && teacher.user_id !== user.id) denied();
    const lead = await record('leads', trial.lead_id);
    return trialView({ ...trial, teacher: teacher.name, learner: lead.learner, program: lead.program }, user);
  });
  route('POST', '/trials', admissions, async ({ body, user }) => {
    const lead = await record('leads', str(body.lead_id, 'hồ sơ'));
    if (!['new', 'consulting', 'trial_done'].includes(lead.status)) conflict('Hồ sơ hiện không thể đặt lịch thử.');
    const teacher = (await activeTeacher(str(body.teacher_id, 'giáo viên'))).id;
    const [starts, ends] = windowFrom(body);
    await calendarConflict({ starts, ends, teacher });
    const target = id();
    await run('INSERT INTO trials(id,lead_id,teacher_id,starts,ends) VALUES (?,?,?,?,?)', target, lead.id, teacher, starts, ends);
    await run("UPDATE leads SET status='trial_scheduled' WHERE id=?", lead.id);
    await activity(user, lead.id, 'trial.scheduled', vnTime(starts));
    await audit(user, 'trial.scheduled', target);
    return reply({ id: target }, 201);
  });
  route('PATCH', '/trials/:id', admissions, async ({ body, user, params: [target] }) => {
    const trial = await record('trials', target);
    requireVersion(trial, body.version);
    if (trial.status !== 'scheduled') conflict('Lịch thử đã kết thúc.');
    const action = option(body.action, ['reschedule', 'completed', 'absent', 'cancelled'], 'thao tác');
    if (action === 'reschedule') {
      const [starts, ends] = windowFrom(body);
      const teacher = (await activeTeacher(str(body.teacher_id, 'giáo viên'))).id;
      await calendarConflict({ starts, ends, teacher, trial: target });
      await run('UPDATE trials SET starts=?, ends=?, teacher_id=?, version=version+1 WHERE id=?', starts, ends, teacher, target);
      await activity(user, trial.lead_id, 'trial.rescheduled', vnTime(trial.starts) + ' → ' + vnTime(starts));
    } else {
      const note = str(body.outcome, 'kết quả hoặc lý do', 1000, action === 'absent');
      await run('UPDATE trials SET status=?, outcome=?, version=version+1 WHERE id=?', action, note, target);
      await run('UPDATE leads SET status=? WHERE id=?', action === 'completed' ? 'trial_done' : 'consulting', trial.lead_id);
      await activity(user, trial.lead_id, 'trial.' + action, note);
    }
    await audit(user, 'trial.' + action, target);
    return { id: target };
  });

  route('POST', '/leads/:id/convert', admissions, async ({ user, body, params: [target] }) => {
    const lead = await record('leads', target);
    const previous = await get('SELECT * FROM enrollments WHERE lead_id=?', target);
    if (previous) return previous;
    if (lead.status !== 'trial_done') conflict('Cần ghi kết quả học thử trước khi ghi danh.');
    const student = body.student_id ? (await record('students', str(body.student_id, 'học viên'))).id : id();
    const guardian = body.guardian_id ? (await record('guardians', str(body.guardian_id, 'phụ huynh'))).id : id();
    if (!body.student_id) await run('INSERT INTO students VALUES (?,?)', student, str(body.student_name || lead.learner, 'tên học viên'));
    if (!body.guardian_id) await run('INSERT INTO guardians VALUES (?,?,?)', guardian, lead.contact, lead.channel);
    await run('INSERT INTO student_guardians VALUES (?,?) ON DUPLICATE KEY UPDATE student_id=student_id', student, guardian);
    const enrollment = id();
    await run('INSERT INTO enrollments VALUES (?,?,?,?,?)', enrollment, student, target, lead.program, today());
    await run("UPDATE leads SET status='enrolled' WHERE id=?", target);
    await activity(user, target, 'enrolled');
    await audit(user, 'enrollment.created', enrollment);
    return reply(await record('enrollments', enrollment), 201);
  });
  route('GET', '/students', directory, async ({ url }) => listing(await all('SELECT * FROM students ORDER BY name'), url, row => row.name));
  route('GET', '/students/:id', directory, async ({ params: [target] }) => ({
    ...await record('students', target),
    guardians: await all('SELECT g.* FROM guardians g JOIN student_guardians sg ON sg.guardian_id=g.id WHERE sg.student_id=? ORDER BY name', target),
    enrollments: await all('SELECT * FROM enrollments WHERE student_id=? ORDER BY enrolled_on DESC', target)
  }));
  route('GET', '/guardians', directory, async ({ url }) => listing(await all('SELECT * FROM guardians ORDER BY name'), url, row => row.name + ' ' + row.contact));
  route('GET', '/guardians/:id', directory, async ({ params: [target] }) => ({
    ...await record('guardians', target),
    students: await all('SELECT s.* FROM students s JOIN student_guardians sg ON sg.student_id=s.id WHERE sg.guardian_id=? ORDER BY name', target)
  }));
  route('GET', '/enrollments', [...new Set([...directory, ...finance])], async ({ url }) => listing(await all(`SELECT e.*, s.name,
    (SELECT class_id FROM memberships WHERE enrollment_id=e.id AND ends IS NULL) AS class_id
    FROM enrollments e JOIN students s ON s.id=e.student_id ORDER BY e.enrolled_on DESC, s.name`), url, row => row.name + ' ' + row.program));
  route('GET', '/teachers', directory, async ({ url }) => listing(await all(`SELECT t.id,t.name,
    CASE WHEN u.role='teacher' THEN u.state ELSE 'locked' END AS state
    FROM teachers t JOIN users u ON u.id=t.user_id ORDER BY t.name`), url, row => row.name));
  route('GET', '/teachers/:id', directory, async ({ params: [target] }) => ({
    ...found(await get(`SELECT t.id,t.name,CASE WHEN u.role='teacher' THEN u.state ELSE 'locked' END AS state
      FROM teachers t JOIN users u ON u.id=t.user_id WHERE t.id=?`, target)),
    assignments: await all('SELECT a.*, c.name FROM assignments a JOIN classes c ON c.id=a.class_id WHERE teacher_id=? ORDER BY starts DESC', target)
  }));
  route('PATCH', '/teachers/:id', academic, async ({ user, body, params: [target] }) => {
    await record('teachers', target);
    const name = str(body.name, 'tên hiển thị');
    await run('UPDATE teachers SET name=? WHERE id=?', name, target);
    await audit(user, 'teacher.updated', target);
    return { id: target, name };
  });

  async function roster(classId, on) {
    return await all(`SELECT DISTINCT s.id,s.name FROM memberships m
      JOIN enrollments e ON e.id=m.enrollment_id JOIN students s ON s.id=e.student_id
      WHERE class_id=? AND starts<=? AND (ends IS NULL OR ends>?) ORDER BY s.name`, classId, on, on);
  }

  async function isClassTeacher(user, classId) {
    if (user.role !== 'teacher') return true;
    return (await assignment(classId, today()))?.user_id === user.id;
  }

  route('GET', '/classes', [...new Set([...directory, 'teacher'])], async ({ user, url }) => {
    const rows = await filterRows(await all('SELECT * FROM classes ORDER BY name'), row => isClassTeacher(user, row.id));
    const views = await mapRows(rows, async row => ({ ...row, size: (await roster(row.id, today())).length, teacher: (await assignment(row.id, today()))?.name || '' }));
    return listing(views, url, row => row.name + ' ' + row.program);
  });
  route('GET', '/classes/:id', [...new Set([...directory, 'teacher'])], async ({ user, params: [target] }) => {
    const group = await record('classes', target);
    if (!await isClassTeacher(user, target)) denied();
    const view = { ...group, students: await roster(target, today()), teacher: (await assignment(target, today()))?.name || '' };
    if (user.role === 'teacher') return view;
    return {
      ...view,
      assignments: await all('SELECT a.*, t.name FROM assignments a JOIN teachers t ON t.id=a.teacher_id WHERE class_id=? ORDER BY starts DESC', target),
      memberships: await all(`SELECT m.*, s.name FROM memberships m JOIN enrollments e ON e.id=m.enrollment_id
        JOIN students s ON s.id=e.student_id WHERE class_id=? ORDER BY m.starts DESC,s.name`, target)
    };
  });
  route('POST', '/classes', academic, async ({ body, user }) => {
    const group = id();
    const name = str(body.name, 'tên lớp');
    const program = option(body.program, programs, 'chương trình');
    const capacity = number(body.capacity, 1, 100, 'sĩ số');
    await run('INSERT INTO classes VALUES (?,?,?,?)', group, name, program, capacity);
    await audit(user, 'class.created', group);
    return reply({ id: group }, 201);
  });
  route('PATCH', '/classes/:id', academic, async ({ body, user, params: [target] }) => {
    await record('classes', target);
    const capacity = number(body.capacity, 1, 100, 'sĩ số');
    const relevant = await all('SELECT DISTINCT starts FROM memberships WHERE class_id=? AND starts>=?', target, today());
    if (await someRow([{ starts: today() }, ...relevant], async row => (await roster(target, row.starts)).length > capacity)) conflict('Sĩ số mới thấp hơn số học viên đã xếp.');
    await run('UPDATE classes SET name=?, capacity=? WHERE id=?', str(body.name, 'tên lớp'), capacity, target);
    await audit(user, 'class.updated', target);
    return { id: target };
  });
  route('POST', '/classes/:id/assignments', academic, async ({ body, user, params: [target] }) => {
    await record('classes', target);
    const teacher = (await activeTeacher(str(body.teacher_id, 'giáo viên'))).id;
    const starts = date(body.starts);
    if (starts < today()) bad('Ngày hiệu lực không được trước hôm nay.');
    const current = await get('SELECT * FROM assignments WHERE class_id=? ORDER BY starts DESC LIMIT 1', target);
    if (current && current.starts >= starts) {
      if (current.starts === starts && current.teacher_id === teacher) return { id: current.id };
      conflict('Ngày hiệu lực phải sau phân công cuối cùng.');
    }
    const lessons = (await all("SELECT * FROM class_sessions WHERE class_id=? AND (status='completed' OR (status='scheduled' AND substitute IS NULL))", target))
      .filter(row => vnTime(row.starts).slice(0, 10) >= starts);
    for (const lesson of lessons) {
      if (lesson.status === 'completed' || await get('SELECT 1 FROM attendance WHERE session_id=?', lesson.id) || lesson.lesson_log) {
        conflict('Có buổi đã ghi nhận trong giai đoạn phân công mới.');
      }
      await calendarConflict({ ...lesson, teacher, classId: target, session: lesson.id });
    }
    const assignmentId = id();
    if (current) await run('UPDATE assignments SET ends=? WHERE id=?', starts, current.id);
    await run('INSERT INTO assignments VALUES (?,?,?,?,NULL)', assignmentId, target, teacher, starts);
    await audit(user, 'class.assigned', assignmentId);
    return reply({ id: assignmentId }, 201);
  });
  route('POST', '/enrollments/:id/place', directory, async ({ body, user, params: [target] }) => {
    const enrollment = await record('enrollments', target);
    const group = await record('classes', str(body.class_id, 'lớp'));
    const on = date(body.starts || today());
    if (on < today() || on < enrollment.enrolled_on) bad('Ngày xếp lớp phải từ hôm nay và sau khi ghi danh.');
    if (enrollment.program !== group.program) conflict('Chương trình của lớp khác chương trình ghi danh.');
    const previous = await get('SELECT * FROM memberships WHERE enrollment_id=? AND ends IS NULL', target);
    if (previous?.class_id === group.id && previous.starts === on) return { id: previous.id };
    if (previous?.class_id === group.id) conflict('Ghi danh đã có lượt xếp vào lớp này.');
    if (previous && previous.starts >= on) conflict('Ngày chuyển lớp phải sau ngày bắt đầu lượt trước.');
    const overlapping = await get(`SELECT m.id FROM memberships m JOIN enrollments e ON e.id=m.enrollment_id
      WHERE e.student_id=? AND m.enrollment_id<>? AND m.class_id=? AND (m.ends IS NULL OR m.ends>?)`, enrollment.student_id, target, group.id, on);
    if (overlapping) conflict('Học viên đã có một ghi danh xếp vào lớp này.');
    const future = await all('SELECT DISTINCT starts FROM memberships WHERE class_id=? AND starts>?', group.id, on);
    if (await someRow([{ starts: on }, ...future], async row => (await roster(group.id, row.starts)).length >= group.capacity)) conflict('Lớp đã đủ sĩ số trong giai đoạn xếp lớp.');
    const affectedClasses = [group.id, previous?.class_id || ''];
    const writtenLessons = await all(`SELECT s.* FROM class_sessions s WHERE class_id IN (?,?)
      AND (status='completed' OR lesson_log<>'' OR EXISTS(SELECT 1 FROM attendance WHERE session_id=s.id))`, ...affectedClasses);
    if (writtenLessons.some(lesson => vnTime(lesson.starts).slice(0, 10) >= on)) conflict('Ngày xếp lớp ảnh hưởng đến buổi đã ghi nhận.');
    if (await get(`SELECT 1 FROM class_sessions s JOIN coaching_sessions c ON c.starts<s.ends AND c.ends>s.starts
      WHERE s.class_id=? AND s.status<>'cancelled' AND s.starts>=? AND c.student_id=? AND c.state='scheduled'`,
      group.id, time(on + 'T00:00'), enrollment.student_id)) {
      conflict('Lịch lớp trùng lịch coaching của học viên.', 'SCHEDULE_CONFLICT');
    }
    if (previous) await run('UPDATE memberships SET ends=? WHERE id=?', on, previous.id);
    const membership = id();
    await run('INSERT INTO memberships VALUES (?,?,?,?,NULL)', membership, target, group.id, on);
    await audit(user, 'enrollment.placed', membership);
    return reply({ id: membership }, 201);
  });

  function requireVersion(row, version) {
    if (row.version !== number(version, 1, Number.MAX_SAFE_INTEGER, 'phiên bản')) {
      conflict('Dữ liệu vừa thay đổi. Tải bản mới và kiểm tra lại trước khi lưu.', 'STALE_VERSION');
    }
  }

  async function sessionView(row) {
    const group = await record('classes', row.class_id);
    return {
      ...local(row), original_start: vnTime(row.original_start), class_name: group.name,
      teacher: (await lessonTeacher(row))?.name || '', date: vnTime(row.starts).slice(0, 10)
    };
  }

  route('GET', '/sessions', teaching, async ({ user, url }) => {
    const incomplete = url.searchParams.get('incomplete') === 'true';
    const from = url.searchParams.get('from') || (incomplete ? '' : today());
    const start = from ? time(date(from) + 'T00:00') : null;
    const to = incomplete ? url.searchParams.get('to') : null;
    if (to && from && to < from) bad('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.');
    const days = url.searchParams.get('days');
    const end = to ? shiftDays(time(date(to) + 'T00:00'), 1)
      : start && (!incomplete || days) ? shiftDays(start, number(Number(days ?? 7), 1, 31, 'số ngày')) : null;
    const classId = url.searchParams.get('class_id');
    const filters = [];
    const values = [];
    if (start) { filters.push('starts>=?'); values.push(start); }
    if (end) { filters.push('starts<?'); values.push(end); }
    if (classId) { filters.push('class_id=?'); values.push(classId); }
    if (incomplete) { filters.push("status='scheduled' AND ends<=?"); values.push(now()); }
    const where = filters.length ? ' WHERE ' + filters.join(' AND ') : '';
    const rows = await all('SELECT * FROM class_sessions' + where + (incomplete ? ' ORDER BY starts DESC,id' : ' ORDER BY starts,id'), ...values);
    const visible = user.role !== 'teacher' ? rows : await filterRows(rows, async row => (await lessonTeacher(row))?.user_id === user.id);
    return listing(await mapRows(visible, sessionView), url, row => row.class_name + ' ' + row.teacher);
  });
  route('GET', '/sessions/:id', teaching, async ({ user, params: [target] }) => {
    const lesson = await record('class_sessions', target);
    await lessonScope(user, lesson);
    const view = await sessionView(lesson);
    return { ...view, students: await roster(lesson.class_id, view.date), attendance: await all('SELECT student_id,status FROM attendance WHERE session_id=?', target) };
  });

  async function createLesson({ classId, starts, ends, recurring, makeup }) {
    const teacher = await assignment(classId, vnTime(starts).slice(0, 10));
    if (!teacher) conflict('Cần phân công giáo viên có hiệu lực vào ngày học.');
    await activeTeacher(teacher.id);
    await calendarConflict({ starts, ends, teacher: teacher.id, classId });
    const target = id();
    await run('INSERT INTO class_sessions(id,class_id,recurring_id,original_start,starts,ends,makeup_for) VALUES (?,?,?,?,?,?,?)',
      target, classId, recurring ?? null, starts, starts, ends, makeup ?? null);
    return target;
  }

  route('POST', '/sessions', academic, async ({ body, req, user }) => {
    const classId = (await record('classes', str(body.class_id, 'lớp'))).id;
    const [starts, ends] = windowFrom(body);
    const weeks = number(body.weeks ?? 1, 1, 26, 'số tuần');
    const target = await repeat('schedule', req.headers['idempotency-key'], [classId, starts, ends, weeks], async () => {
      let recurring;
      if (weeks > 1) {
        const previous = await get('SELECT id FROM recurring_schedules WHERE class_id=? AND starts=? AND ends=? AND weeks=?', classId, starts, ends, weeks);
        if (previous) return previous.id;
        recurring = id();
        await run('INSERT INTO recurring_schedules VALUES (?,?,?,?,?)', recurring, classId, starts, ends, weeks);
      }
      const sessions = [];
      for (let week = 0; week < weeks; week++) {
        sessions.push(await createLesson({ classId, starts: shiftDays(starts, week * 7), ends: shiftDays(ends, week * 7), recurring }));
      }
      await audit(user, 'schedule.created', recurring || sessions[0]);
      return recurring || sessions[0];
    });
    return reply({ id: target, sessions: weeks === 1 ? [target] : (await all('SELECT id FROM class_sessions WHERE recurring_id=? ORDER BY original_start', target)).map(row => row.id) }, 201);
  });
  route('POST', '/sessions/:id/reschedule', academic, async ({ user, body, params: [target] }) => {
    const lesson = await record('class_sessions', target);
    requireVersion(lesson, body.version);
    if (lesson.status !== 'scheduled' || lesson.lesson_log || await get('SELECT 1 FROM attendance WHERE session_id=?', target)) {
      conflict('Chỉ đổi, hủy hoặc phân công dạy thay khi buổi chưa được ghi nhận.');
    }
    const action = option(body.action || 'reschedule', ['reschedule', 'substitute', 'cancel'], 'thao tác');
    const reason = str(body.reason, 'lý do', 300);
    if (action === 'cancel') {
      await run("UPDATE class_sessions SET status='cancelled', version=version+1 WHERE id=?", target);
    } else {
      const [starts, ends] = action === 'reschedule' ? windowFrom(body) : [lesson.starts, lesson.ends];
      const substitute = action === 'substitute'
        ? (body.teacher_id ? (await activeTeacher(str(body.teacher_id, 'giáo viên'))).id : null)
        : lesson.substitute;
      const teacher = substitute || (await assignment(lesson.class_id, vnTime(starts).slice(0, 10)))?.id;
      if (!teacher) conflict('Chưa phân công giáo viên vào ngày học.');
      await activeTeacher(teacher);
      await calendarConflict({ starts, ends, teacher, classId: lesson.class_id, session: target });
      await run('UPDATE class_sessions SET starts=?,ends=?,substitute=?,version=version+1 WHERE id=?', starts, ends, substitute, target);
    }
    const updated = await record('class_sessions', target);
    await run('INSERT INTO session_changes VALUES (?,?,?,?,?,?,?,?,?,?)', id(), target, user.id, action, lesson.starts, lesson.ends,
      updated.starts, updated.ends, reason, now());
    await audit(user, 'session.' + action, target);
    return sessionView(updated);
  });
  route('GET', '/sessions/:id/history', academic, async ({ params: [target] }) => {
    await record('class_sessions', target);
    return { items: await all('SELECT action,previous_start,previous_end,new_start,new_end,reason,at FROM session_changes WHERE session_id=? ORDER BY ordinal DESC', target) };
  });
  route('POST', '/sessions/:id/makeup', academic, async ({ body, user, params: [target] }) => {
    const original = await record('class_sessions', target);
    if (original.status !== 'cancelled' || original.makeup_for) conflict('Chỉ tạo học bù cho buổi gốc đã hủy.');
    const [starts, ends] = windowFrom(body);
    const previous = await get('SELECT * FROM class_sessions WHERE makeup_for=?', target);
    if (previous) {
      if (previous.starts === starts && previous.ends === ends) return { id: previous.id };
      conflict('Buổi gốc đã có lịch học bù.');
    }
    const lesson = await createLesson({ classId: original.class_id, starts, ends, makeup: target });
    await audit(user, 'session.makeup', lesson);
    return reply({ id: lesson }, 201);
  });

  async function finishLesson(target) {
    const lesson = await record('class_sessions', target);
    const students = await roster(lesson.class_id, vnTime(lesson.starts).slice(0, 10));
    const count = (await get('SELECT COUNT(*) AS total FROM attendance WHERE session_id=?', target)).total;
    const complete = lesson.lesson_log && students.length === count;
    await run('UPDATE class_sessions SET status=?,version=version+1 WHERE id=?', complete ? 'completed' : 'scheduled', target);
    return await sessionView(await record('class_sessions', target));
  }

  route('PUT', '/sessions/:id/attendance', teaching, async ({ user, body, params: [target] }) => {
    const lesson = await record('class_sessions', target);
    await lessonScope(user, lesson);
    requireVersion(lesson, body.version);
    if (lesson.status === 'cancelled') conflict('Buổi học đã hủy.');
    const students = await roster(lesson.class_id, vnTime(lesson.starts).slice(0, 10));
    const allowed = new Set(students.map(student => student.id));
    if (!Array.isArray(body.entries) || body.entries.length > allowed.size) bad('Danh sách điểm danh không hợp lệ.');
    const seen = new Set();
    for (const entry of body.entries) {
      if (!allowed.has(entry?.student_id) || seen.has(entry.student_id)) bad('Học viên ngoài danh sách hoặc bị lặp.');
      seen.add(entry.student_id);
      option(entry.status, ['present','late','excused','absent'], 'trạng thái điểm danh');
    }
    await run('INSERT INTO lesson_revisions VALUES (?,?,?,?,?,?)', id(), target, user.id, 'attendance', JSON.stringify(await all('SELECT student_id,status FROM attendance WHERE session_id=?', target)), now());
    await run('DELETE FROM attendance WHERE session_id=?', target);
    for (const entry of body.entries) await run('INSERT INTO attendance VALUES (?,?,?)', target, entry.student_id, entry.status);
    await audit(user, 'session.attendance', target);
    return await finishLesson(target);
  });
  route('PUT', '/sessions/:id/lesson-log', teaching, async ({ user, body, params: [target] }) => {
    const lesson = await record('class_sessions', target);
    await lessonScope(user, lesson);
    requireVersion(lesson, body.version);
    if (lesson.status === 'cancelled') conflict('Buổi học đã hủy.');
    const note = str(body.note, 'nhật ký buổi học', 4000);
    await run('INSERT INTO lesson_revisions VALUES (?,?,?,?,?,?)', id(), target, user.id, 'lesson_log', lesson.lesson_log, now());
    await run('UPDATE class_sessions SET lesson_log=? WHERE id=?', note, target);
    await audit(user, 'session.lesson-log', target);
    return await finishLesson(target);
  });

  const invoiceSql = `SELECT i.*, s.name, s.id AS student_id,
    COALESCE((SELECT SUM(amount) FROM payments WHERE invoice_id=i.id),0) AS collected
    FROM invoices i JOIN enrollments e ON i.enrollment_id=e.id JOIN students s ON s.id=e.student_id`;
  const invoiceView = row => ({ ...row, balance: row.amount - row.collected,
    status: !row.issued_on ? 'draft' : row.collected === row.amount ? 'paid' : row.collected > 0 ? 'partial' : 'issued' });
  const invoiceDetail = async target => invoiceView(found(await get(invoiceSql + ' WHERE i.id=?', target)));
  route('GET', '/invoices', finance, async ({ url }) => listing((await all(invoiceSql + ' ORDER BY period DESC, s.name')).map(invoiceView), url, row => row.name + ' ' + row.period));
  route('GET', '/invoices/:id', finance, async ({ params: [target] }) => ({
    ...await invoiceDetail(target), payments: await all('SELECT * FROM payments WHERE invoice_id=? ORDER BY received_on, ordinal', target)
  }));
  route('POST', '/invoices', finance, async ({ body, user }) => {
    const enrollment = await record('enrollments', str(body.enrollment_id, 'ghi danh'));
    const period = str(body.period, 'kỳ học phí', 7);
    date(period + '-01');
    const due = date(body.due_on);
    const amount = number(body.amount, 1, 1000000000, 'số tiền');
    const previous = await get('SELECT * FROM invoices WHERE enrollment_id=? AND period=?', enrollment.id, period);
    if (previous) {
      if (previous.amount !== amount || previous.due_on !== due) conflict('Ghi danh đã có hóa đơn khác trong kỳ.');
      return await invoiceDetail(previous.id);
    }
    const target = id();
    await run('INSERT INTO invoices VALUES (?,?,?,?,?,NULL)', target, enrollment.id, period, due, amount);
    await audit(user, 'invoice.created', target);
    return reply(await invoiceDetail(target), 201);
  });
  route('POST', '/invoices/:id/issue', finance, async ({ user, params: [target] }) => {
    const invoice = await invoiceDetail(target);
    if (invoice.issued_on) return invoice;
    if (invoice.due_on < today()) conflict('Hạn thanh toán đã qua.');
    await run('UPDATE invoices SET issued_on=? WHERE id=?', today(), target);
    await audit(user, 'invoice.issued', target);
    return await invoiceDetail(target);
  });
  route('GET', '/payments', finance, async ({ url }) => {
    const rows = await all(`SELECT p.*, s.name, i.period FROM payments p JOIN invoices i ON i.id=p.invoice_id
      JOIN enrollments e ON e.id=i.enrollment_id JOIN students s ON s.id=e.student_id ORDER BY p.received_on DESC, p.ordinal DESC`);
    return listing(rows, url, row => row.name + ' ' + (row.reference || '') + ' ' + row.method);
  });
  route('POST', '/payments', finance, async ({ body, req, user }) => {
    const invoice = await invoiceDetail(str(body.invoice_id, 'hóa đơn'));
    const amount = number(body.amount, 1, 1000000000, 'số tiền');
    const received = date(body.received_on);
    if (received > today()) bad('Ngày nhận không được sau hôm nay.');
    const method = option(body.method, ['cash','transfer'], 'phương thức');
    const reference = str(body.reference, 'tham chiếu giao dịch', 100, method === 'cash') || null;
    const target = await repeat('payment', req.headers['idempotency-key'], [invoice.id, amount, received, method, reference], async () => {
      if (reference) {
        const previous = await get('SELECT * FROM payments WHERE reference=?', reference);
        if (previous) {
          if (previous.invoice_id === invoice.id && previous.amount === amount && previous.received_on === received && previous.method === method) return previous.id;
          conflict('Tham chiếu giao dịch đã được dùng.');
        }
      }
      if (!invoice.issued_on || invoice.balance < amount) conflict('Hóa đơn chưa phát hành hoặc số tiền vượt công nợ.');
      const payment = id();
      await run('INSERT INTO payments(id,invoice_id,amount,received_on,method,reference) VALUES (?,?,?,?,?,?)', payment, invoice.id, amount, received, method, reference);
      await audit(user, 'payment.recorded', payment);
      return payment;
    });
    return reply({ payment: await record('payments', target), balance: (await invoiceDetail(invoice.id)).balance }, 201);
  });
  route('POST', '/payments/:id/reconcile', finance, async ({ user, params: [target] }) => {
    const payment = await record('payments', target);
    if (payment.reconciled_at) return payment;
    await run('UPDATE payments SET reconciled_at=?,reconciled_by=? WHERE id=?', now(), user.id, target);
    await audit(user, 'payment.reconciled', target);
    return await record('payments', target);
  });

  async function reports(user, url) {
    const current = today();
    const from = date(url.searchParams.get('from') || current.slice(0, 7) + '-01');
    const to = date(url.searchParams.get('to') || current);
    if (to < from || Date.parse(to) - Date.parse(from) > 366 * dayMs) bad('Kỳ báo cáo tối đa một năm.');
    const classId = str(url.searchParams.get('class_id'), 'lớp', 120, true);
    const source = str(url.searchParams.get('source'), 'nguồn', 100, true);
    const starts = time(from + 'T00:00');
    const ends = shiftDays(time(to + 'T00:00'), 1);
    const result = { from, to };
    const includeLead = async row => (!source || row.source === source) &&
      (!classId || await get(`SELECT m.id FROM memberships m JOIN enrollments e ON e.id=m.enrollment_id
        WHERE e.lead_id=? AND m.class_id=? AND m.starts<=? AND (m.ends IS NULL OR m.ends>?)`, row.id, classId, to, from));
    const includeInvoice = async row => (!source || await get('SELECT 1 FROM leads l JOIN enrollments e ON e.lead_id=l.id WHERE e.id=? AND l.source=?', row.enrollment_id, source)) &&
      (!classId || await get('SELECT 1 FROM memberships WHERE enrollment_id=? AND class_id=? AND starts<=? AND (ends IS NULL OR ends>?)', row.enrollment_id, classId, to, from));
    if (has(admissions, user.role)) {
      const leadRows = await filterRows(await all('SELECT id,learner,program,source,status,created FROM leads ORDER BY created DESC'), includeLead);
      const leads = leadRows.filter(row => row.created >= starts && row.created < ends);
      const leadIds = new Set(leadRows.map(row => row.id));
      const enrollments = (await all('SELECT e.*, s.name FROM enrollments e JOIN students s ON s.id=e.student_id WHERE e.enrolled_on BETWEEN ? AND ? ORDER BY enrolled_on DESC', from, to))
        .filter(row => leadIds.has(row.lead_id));
      result.admissions = { received: leads.length, enrolled: enrollments.length, leads: listing(leads, url), enrollments: listing(enrollments, url) };
    }
    if (has(academic, user.role)) {
      const rows = await all('SELECT * FROM class_sessions WHERE starts>=? AND starts<? AND status<>? ORDER BY starts', starts, ends, 'cancelled');
      const sessions = await mapRows(rows.filter(row => !classId || row.class_id === classId), async row => {
          const { lesson_log, ...view } = await sessionView(row);
          const entries = await all(`SELECT a.student_id,a.status,s.name FROM attendance a JOIN students s ON s.id=a.student_id WHERE a.session_id=?`, row.id);
          return { ...view, present: entries.filter(entry => ['present','late'].includes(entry.status)).length,
            roster: (await roster(row.class_id, view.date)).length,
            recorded: entries.length };
      });
      result.academic = {
        classes: new Set(sessions.map(row => row.class_id)).size, sessions: sessions.length,
        incomplete: sessions.filter(row => row.status === 'scheduled' && row.ends <= vnTime(now())).length,
        present: sessions.reduce((total, row) => total + row.present, 0),
        expected: sessions.filter(row => row.ends <= vnTime(now()) || row.recorded > 0).reduce((total, row) => total + row.roster, 0),
        rows: listing(sessions, url)
      };
    }
    if (has(finance, user.role)) {
      const invoices = await filterRows(await all(invoiceSql + ' WHERE issued_on IS NOT NULL ORDER BY issued_on DESC'), includeInvoice);
      const invoiceIds = new Set(invoices.map(row => row.id));
      const payments = (await all(`SELECT p.*, s.name FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN enrollments e ON e.id=i.enrollment_id
        JOIN students s ON s.id=e.student_id WHERE received_on<=? ORDER BY received_on DESC, p.ordinal DESC`, to)).filter(row => invoiceIds.has(row.invoice_id));
      const inPeriod = payments.filter(row => row.received_on >= from);
      const throughPeriod = new Map();
      for (const row of payments) throughPeriod.set(row.invoice_id, (throughPeriod.get(row.invoice_id) || 0) + row.amount);
      const adjusted = invoices.filter(row => row.issued_on <= to)
        .map(row => invoiceView({ ...row, collected: throughPeriod.get(row.id) || 0 }));
      result.finance = {
        billed: adjusted.filter(row => row.issued_on >= from).reduce((total, row) => total + row.amount, 0),
        collected: inPeriod.reduce((total, row) => total + row.amount, 0),
        outstanding: adjusted.reduce((total, row) => total + row.balance, 0),
        invoices: listing(adjusted, url), payments: listing(inPeriod, url)
      };
    }
    return result;
  }

  route('GET', '/reports', [...new Set([...directory, ...finance])], async ({ user, url }) => await reports(user, url));
  route('GET', '/dashboard', ['admin', 'ceo', 'academic', 'admissions', 'teacher', 'finance'], async ({ user, url }) => {
    if (user.role === 'admin') {
      return { users: (await get('SELECT COUNT(*) AS total FROM users')).total, pending: (await get("SELECT COUNT(*) AS total FROM users WHERE state='invited'")).total };
    }
    if (user.role === 'teacher') {
      const classes = await filterRows(await all('SELECT id FROM classes'), row => isClassTeacher(user, row.id));
      const start = time(today() + 'T00:00');
      const rows = await all("SELECT * FROM class_sessions WHERE starts>=? AND starts<? AND status='scheduled'", start, shiftDays(start, 7));
      const sessions = await filterRows(rows, async row => (await lessonTeacher(row))?.user_id === user.id);
      return { classes: classes.length, sessions: await mapRows(sessions, sessionView) };
    }
    const result = await reports(user, url);
    if (result.academic) {
      result.pending = await mapRows(await all("SELECT * FROM class_sessions WHERE status='scheduled' AND ends<=? ORDER BY starts DESC LIMIT 25", now()), sessionView);
    }
    return result;
  });

  registerGrowth(store, {
    route, audit, record, listing, reply, str, option, number, email, date, time, windowFrom, vnTime,
    bad, found, denied, conflict, requireVersion, activeTeacher, calendarConflict, issueInvitation, academic, teaching
  });

  const tick = registerScale(store, {
    route, audit, record, listing, reply, str, option, number, date, bad, found, denied, conflict,
    requireVersion, lessonTeacher, vnTime, finance, repeat, roster
  });

  async function api(req, res, url, registeredRoute) {
    const entry = registeredRoute ?? routes.find(item => item.method === req.method && item.match.test(url.pathname));
    const match = entry?.match.exec(url.pathname);
    if (!match) fail(404, 'NOT_FOUND', 'Không tìm thấy API.');
    const change = entry.method !== 'GET';
    if (change && req.headers.origin && req.headers.origin !== (origin || 'http://' + req.headers.host)) denied();
    const body = change ? await readBody(req, entry.bodyLimit) : undefined;
    const execute = async () => {
      const sessionValue = /(?:^|;\s*)hoper_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
      const session = sessionValue && hash(sessionValue);
      const user = session && await get(`SELECT u.* FROM users u JOIN login_sessions s ON s.user_id=u.id
        WHERE s.token=? AND s.expires>? AND u.state='active'`, session, Date.now());
      if (entry.access !== publicAccess && !user) fail(401, 'AUTH_REQUIRED', 'Vui lòng đăng nhập.');
      if (Array.isArray(entry.access) && !has(entry.access, user.role)) denied();
      const params = match.slice(1);
      const output = await entry.handle({ req, res, url, user, session, body, params, ip: req.socket.remoteAddress || 'unknown' });
      return 'body' in output && 'status' in output ? output : reply(output);
    };
    return transaction(execute, { readOnly: !change });
  }
  api.routes = Object.freeze(routes);
  api.tick = tick;
  return api;
}
