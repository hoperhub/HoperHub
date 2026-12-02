import { id, now, today, programs, filterRows } from './db.js';

export function registerGrowth(store, api) {
  const { run, get, all } = store;
  const { route, audit, record, listing, reply, str, option, number, email, date, time, windowFrom, vnTime,
    bad, found, denied, conflict, requireVersion, activeTeacher, calendarConflict, issueInvitation, academic, teaching } = api;
  const parent = ['parent'];
  const create = target => reply({ id: target }, 201);
  const studentKey = value => str(value, 'học viên');
  const byStudent = 'SELECT s.id, s.name FROM students s';
  const assigned = `SELECT 1 FROM enrollments e JOIN memberships m ON m.enrollment_id=e.id
    JOIN assignments a ON a.class_id=m.class_id JOIN teachers t ON t.id=a.teacher_id
    WHERE e.student_id=s.id AND t.user_id=? AND m.starts<=? AND (m.ends IS NULL OR m.ends>?)
    AND a.starts<=? AND (a.ends IS NULL OR a.ends>?)`;

  async function studentScope(user, target) {
    if (user.role !== 'teacher') return await record('students', target);
    const on = today();
    return await get(byStudent + ' WHERE s.id=? AND EXISTS (' + assigned + ')', target, user.id, on, on, on, on) || denied();
  }

  function checkVersion(row, revision) {
    requireVersion({ version: row.revision }, revision);
  }

  const criteriaFor = row => JSON.parse(row.criteria);
  const rubricView = row => ({ ...row, criteria: criteriaFor(row) });
  const assessSql = `SELECT a.*, r.program, r.version AS rubric_version, r.title AS rubric_title, r.criteria
    FROM assessments a JOIN rubric_versions r ON r.id=a.rubric_id`;
  const assessView = ({ criteria, ...row }) => ({ ...row, criterion_name: JSON.parse(criteria)[row.criterion] });
  const coachSql = `SELECT c.*, t.name AS teacher, t.user_id, s.name AS student
    FROM coaching_sessions c JOIN teachers t ON t.id=c.teacher_id JOIN students s ON s.id=c.student_id`;
  const coachView = ({ user_id, ...row }) => ({ ...row, starts: vnTime(row.starts), ends: vnTime(row.ends) });
  const milestoneSql = 'SELECT a.*, c.title AS challenge FROM achievements a JOIN challenges c ON c.id=a.challenge_id';

  route('GET', '/growth/students', teaching, async ({ user, url }) => {
    const on = today();
    const rows = user.role === 'teacher'
      ? await all(byStudent + ' WHERE EXISTS (' + assigned + ') ORDER BY s.name', user.id, on, on, on, on)
      : await all(byStudent + ' ORDER BY s.name');
    return listing(rows, url, row => row.name);
  });
  route('GET', '/rubrics', teaching, async ({ url }) => {
    const latest = url.searchParams.get('latest') === 'true';
    const where = latest ? ' WHERE version=(SELECT MAX(version) FROM rubric_versions WHERE program=r.program)' : '';
    return listing((await all('SELECT r.* FROM rubric_versions r' + where + ' ORDER BY program,version DESC')).map(rubricView), url, row => row.title + ' ' + row.program);
  });
  route('POST', '/rubrics', academic, async ({ user, body }) => {
    const program = option(body.program, programs, 'chương trình');
    const title = str(body.title, 'tên bộ tiêu chí');
    if (!Array.isArray(body.criteria) || body.criteria.length < 1 || body.criteria.length > 12) bad('Nhập từ 1 đến 12 tiêu chí.');
    const criteria = body.criteria.map(value => str(value, 'tiêu chí', 240));
    if (new Set(criteria.map(value => value.toLowerCase())).size !== criteria.length) bad('Tiêu chí bị lặp.');
    const latest = await get('SELECT * FROM rubric_versions WHERE program=? ORDER BY version DESC LIMIT 1', program);
    const encoded = JSON.stringify(criteria);
    if (latest?.title === title && latest.criteria === encoded) return { id: latest.id };
    const target = id();
    await run('INSERT INTO rubric_versions VALUES (?,?,?,?,?,?,?)', target, program, (latest?.version || 0) + 1, title, encoded, user.id, now());
    await audit(user, 'rubric.created', target);
    return create(target);
  });
  route('GET', '/assessments', teaching, async ({ user, url }) => {
    const target = studentKey(url.searchParams.get('student_id'));
    await studentScope(user, target);
    return listing((await all(assessSql + ' WHERE a.student_id=? ORDER BY a.assessed_on DESC,a.created_at DESC', target)).map(assessView), url,
      row => row.criterion_name + ' ' + row.rubric_title);
  });
  route('POST', '/assessments', teaching, async ({ user, body }) => {
    const student = await studentScope(user, studentKey(body.student_id));
    const rubric = await record('rubric_versions', str(body.rubric_id, 'bộ tiêu chí'));
    const criterion = number(body.criterion, 0, criteriaFor(rubric).length - 1, 'tiêu chí');
    const score = number(body.score, 1, 4, 'mức đánh giá');
    const on = date(body.assessed_on);
    if (on > today()) bad('Ngày đánh giá không được sau hôm nay.');
    const evidence = str(body.evidence, 'minh chứng nội bộ', 1600);
    if (!await get('SELECT 1 FROM enrollments WHERE student_id=? AND program=? AND enrolled_on<=?', student.id, rubric.program, on)) {
      conflict('Học viên chưa ghi danh chương trình của bộ tiêu chí vào ngày đánh giá.');
    }
    if (user.role === 'teacher' && !await get(byStudent + ' WHERE s.id=? AND EXISTS (' + assigned + ` AND e.program=?)`,
      student.id, user.id, on, on, on, on, rubric.program)) denied();
    if ((await get('SELECT MAX(version) AS version FROM rubric_versions WHERE program=?', rubric.program)).version !== rubric.version) {
      conflict('Đã có phiên bản tiêu chí mới. Tải lại trước khi ghi đánh giá.', 'STALE_VERSION');
    }
    const target = id();
    await run('INSERT INTO assessments VALUES (?,?,?,?,?,?,?,?,?)', target, student.id, rubric.id, criterion, score, on, evidence, user.id, now());
    await audit(user, 'assessment.recorded', target);
    return create(target);
  });

  async function coachScope(user, row) {
    if (user.role === 'teacher') {
      if (row.user_id !== user.id) denied();
      await studentScope(user, row.student_id);
    }
  }

  async function coachTime(student, teacher, body, target = '') {
    const [starts, ends] = windowFrom(body);
    if (await get(`SELECT 1 FROM coaching_sessions WHERE student_id=? AND state='scheduled'
      AND starts<? AND ends>? AND id<>?`, student, ends, starts, target)) {
      conflict('Học viên đã có lịch coaching trùng giờ.', 'SCHEDULE_CONFLICT');
    }
    await calendarConflict({ starts, ends, teacher, coaching: target, student });
    return [starts, ends];
  }

  route('GET', '/coaching-sessions', teaching, async ({ user, url }) => {
    const target = url.searchParams.get('student_id');
    if (target) await studentScope(user, studentKey(target));
    const rows = target ? await all(coachSql + ' WHERE c.student_id=? ORDER BY c.starts DESC', target)
      : await all(coachSql + ' ORDER BY c.starts DESC');
    const on = today();
    const scoped = user.role === 'teacher'
      ? await filterRows(rows, async row => row.user_id === user.id && await get(byStudent + ' WHERE s.id=? AND EXISTS (' + assigned + ')', row.student_id, user.id, on, on, on, on))
      : rows;
    return listing(scoped.map(coachView), url, row => row.student + ' ' + row.teacher);
  });
  route('POST', '/coaching-sessions', teaching, async ({ user, body }) => {
    const student = await studentScope(user, studentKey(body.student_id));
    const teacher = await activeTeacher(str(body.teacher_id, 'giáo viên'));
    if (user.role === 'teacher' && teacher.user_id !== user.id) denied();
    const [starts, ends] = await coachTime(student.id, teacher.id, body);
    const target = id();
    await run('INSERT INTO coaching_sessions(id,student_id,teacher_id,starts,ends) VALUES (?,?,?,?,?)', target, student.id, teacher.id, starts, ends);
    await audit(user, 'coaching.scheduled', target);
    return create(target);
  });
  route('GET', '/coaching-sessions/:id', teaching, async ({ user, params: [target] }) => {
    const row = found(await get(coachSql + ' WHERE c.id=?', target));
    await coachScope(user, row);
    return coachView(row);
  });
  route('PATCH', '/coaching-sessions/:id', teaching, async ({ user, body, params: [target] }) => {
    const row = found(await get(coachSql + ' WHERE c.id=?', target));
    await coachScope(user, row);
    requireVersion(row, body.version);
    if (row.state !== 'scheduled') conflict('Buổi coaching đã kết thúc.');
    const action = option(body.action, ['reschedule','completed','cancelled'], 'thao tác');
    if (action === 'reschedule') {
      await activeTeacher(row.teacher_id);
      const [starts, ends] = await coachTime(row.student_id, row.teacher_id, body, target);
      await run('UPDATE coaching_sessions SET starts=?,ends=?,version=version+1 WHERE id=?', starts, ends, target);
    } else {
      const note = str(body.note, 'ghi chú nội bộ', 1600);
      const goal = action === 'completed' ? str(body.goal, 'mục tiêu buổi tiếp theo', 600) : '';
      await run('UPDATE coaching_sessions SET state=?,note=?,goal=?,version=version+1 WHERE id=?', action, note, goal, target);
    }
    await audit(user, 'coaching.' + action, target);
    return coachView(await get(coachSql + ' WHERE c.id=?', target));
  });

  async function studentCalendar(target, from, to) {
    const rows = await all(`SELECT cs.id, c.name AS class_name, cs.starts, cs.ends, cs.status AS session_status,
      a.status AS attendance FROM class_sessions cs JOIN classes c ON c.id=cs.class_id
      LEFT JOIN attendance a ON a.session_id=cs.id AND a.student_id=?
      WHERE cs.starts>=? AND cs.starts<? AND EXISTS (
        SELECT 1 FROM memberships m JOIN enrollments e ON e.id=m.enrollment_id
        WHERE m.class_id=c.id AND e.student_id=?
          AND m.starts<=DATE_FORMAT(DATE_ADD(CAST(REPLACE(LEFT(cs.starts,19),'T',' ') AS DATETIME), INTERVAL 7 HOUR),'%Y-%m-%d') AND (m.ends IS NULL OR m.ends>DATE_FORMAT(DATE_ADD(CAST(REPLACE(LEFT(cs.starts,19),'T',' ') AS DATETIME), INTERVAL 7 HOUR),'%Y-%m-%d')))
      ORDER BY cs.starts`, target, from, to, target);
    return rows.map(row => ({ ...row, starts: vnTime(row.starts), ends: vnTime(row.ends) }));
  }

  const vnBoundary = (offset) => new Date(Date.parse(time(today() + 'T00:00')) + offset * 86400000).toISOString();
  route('GET', '/growth-records/:id', teaching, async ({ user, params: [target] }) => {
    const student = await studentScope(user, target);
    const coaching = (await all(coachSql + " WHERE c.student_id=? AND c.state='completed' ORDER BY c.starts DESC LIMIT 25", target))
      .map(row => user.role === 'teacher' && row.user_id !== user.id ? { id: row.id, starts: vnTime(row.starts), goal: row.goal } : coachView(row));
    return {
      student, assessments: (await all(assessSql + ' WHERE a.student_id=? ORDER BY a.assessed_on DESC,a.created_at DESC LIMIT 50', target)).map(assessView),
      coaching, attendance: (await studentCalendar(target, vnBoundary(-30), vnBoundary(1))).filter(row => row.attendance),
      achievements: await all(milestoneSql + ' WHERE a.student_id=? ORDER BY a.awarded_on DESC LIMIT 25', target)
    };
  });

  route('GET', '/growth/coaches', teaching, async ({ user, url }) => {
    const teachers = await all(`SELECT t.id,t.name,t.user_id FROM teachers t JOIN users u ON u.id=t.user_id
      WHERE u.role='teacher' AND u.state='active' ORDER BY t.name`);
    return listing(teachers.filter(row => user.role !== 'teacher' || row.user_id === user.id)
      .map(({ id, name }) => ({ id, name })), url, row => row.name);
  });

  function reportPeriod(value) {
    const period = str(value, 'kỳ báo cáo (YYYY-MM)', 7);
    date(period + '-01');
    return period;
  }

  async function reportSnapshot(student, period) {
    const from = time(period + '-01T00:00');
    const next = new Date(period + '-01T00:00:00Z');
    next.setUTCMonth(next.getUTCMonth() + 1);
    const until = new Date(+next - 7 * 3600000).toISOString();
    const status = { present: 0, late: 0, excused: 0, absent: 0 };
    for (const row of await studentCalendar(student, from, until)) {
      if (Object.hasOwn(status, row.attendance)) status[row.attendance]++;
    }
    const latest = new Map();
    for (const row of (await all(assessSql + ' WHERE a.student_id=? AND substr(a.assessed_on,1,7)=? ORDER BY a.assessed_on DESC,a.created_at DESC', student, period)).map(assessView)) {
      const key = JSON.stringify([row.program, row.criterion_name]);
      if (!latest.has(key)) latest.set(key, {
        program: row.program, criterion: row.criterion_name, score: row.score, assessed_on: row.assessed_on, rubric_version: row.rubric_version
      });
    }
    return { attendance: status, assessments: [...latest.values()],
      coaching_completed: (await get("SELECT COUNT(*) AS total FROM coaching_sessions WHERE student_id=? AND starts>=? AND starts<? AND state='completed'", student, from, until)).total };
  }

  const reportSql = 'SELECT r.*, s.name AS student FROM parent_report_versions r JOIN students s ON s.id=r.student_id';
  const reportDetail = async target => found(await get(reportSql + ' WHERE r.id=?', target));
  const reportView = row => ({ ...row, snapshot: JSON.parse(row.snapshot) });
  route('GET', '/parent-reports', teaching, async ({ user, url }) => {
    const target = url.searchParams.get('student_id');
    if (target) await studentScope(user, studentKey(target));
    const rows = await all(`SELECT r.id,r.student_id,r.period,r.edition,r.state,r.published_at,s.name AS student
      FROM parent_report_versions r JOIN students s ON s.id=r.student_id
      WHERE (? IS NULL OR r.student_id=?) ORDER BY period DESC,edition DESC,student`, target, target);
    const on = today();
    const scoped = user.role === 'teacher'
      ? await filterRows(rows, row => get(byStudent + ' WHERE s.id=? AND EXISTS (' + assigned + ')', row.student_id, user.id, on, on, on, on)) : rows;
    return listing(scoped, url, row => row.student + ' ' + row.period);
  });
  route('GET', '/parent-reports/:id', teaching, async ({ user, params: [target] }) => {
    const row = await reportDetail(target);
    await studentScope(user, row.student_id);
    return reportView(row);
  });
  route('POST', '/parent-reports', teaching, async ({ user, body }) => {
    const student = await studentScope(user, studentKey(body.student_id));
    const period = reportPeriod(body.period);
    const summary = str(body.summary, 'nhận xét gửi phụ huynh', 3000);
    const previous = await get("SELECT id FROM parent_report_versions WHERE student_id=? AND period=? AND state<>'published'", student.id, period);
    if (previous) conflict('Kỳ này đang có một phiên bản chưa công bố. Mở bản hiện tại để tiếp tục.');
    const revision = (await get('SELECT MAX(edition) AS edition FROM parent_report_versions WHERE student_id=? AND period=?', student.id, period)).edition;
    const target = id();
    await run(`INSERT INTO parent_report_versions(id,student_id,period,edition,summary,snapshot,authored_by)
      VALUES (?,?,?,?,?,?,?)`, target, student.id, period, (revision || 0) + 1, summary, JSON.stringify(await reportSnapshot(student.id, period)), user.id);
    await audit(user, 'parent-report.created', target);
    return create(target);
  });
  route('PATCH', '/parent-reports/:id', teaching, async ({ user, body, params: [target] }) => {
    const row = await reportDetail(target);
    await studentScope(user, row.student_id);
    checkVersion(row, body.version);
    const action = option(body.action, ['edit','submit','return','approve','publish'], 'thao tác');
    if (['return','approve','publish'].includes(action) && !academic.includes(user.role)) denied();
    const allowed = {
      draft: ['edit','submit'], submitted: ['return','approve'], approved: ['return','publish'], published: []
    };
    if (!allowed[row.state].includes(action)) conflict('Không thể thực hiện thao tác ở trạng thái báo cáo hiện tại.');
    if (action === 'edit') {
      const summary = str(body.summary, 'nhận xét gửi phụ huynh', 3000);
      await run('UPDATE parent_report_versions SET summary=?,snapshot=?,revision=revision+1 WHERE id=?',
        summary, JSON.stringify(await reportSnapshot(row.student_id, row.period)), target);
    } else {
      const state = { submit: 'submitted', return: 'draft', approve: 'approved', publish: 'published' }[action];
      const approver = action === 'approve' ? user.id : action === 'publish' ? row.approved_by : null;
      const approvedAt = action === 'approve' ? now() : action === 'publish' ? row.approved_at : null;
      await run('UPDATE parent_report_versions SET state=?,approved_by=?,approved_at=?,published_at=?,revision=revision+1 WHERE id=?',
        state, approver, approvedAt, action === 'publish' ? now() : null, target);
    }
    await audit(user, 'parent-report.' + action, target);
    return reportView(await reportDetail(target));
  });

  route('GET', '/challenges', academic, async ({ url }) => listing(await all('SELECT * FROM challenges ORDER BY event_on DESC'), url, row => row.title));
  route('POST', '/challenges', academic, async ({ user, body }) => {
    const target = id();
    await run('INSERT INTO challenges(id,title,description,event_on) VALUES (?,?,?,?)', target,
      str(body.title, 'tên hoạt động'), str(body.description, 'mô tả hoạt động', 1200), date(body.event_on));
    await audit(user, 'challenge.created', target);
    return create(target);
  });
  route('GET', '/challenges/:id', academic, async ({ params: [target] }) => ({
    ...await record('challenges', target),
    participants: await all(`SELECT p.*, s.name, a.id AS achievement_id, a.published_at FROM challenge_participants p
      JOIN students s ON s.id=p.student_id LEFT JOIN achievements a ON a.student_id=p.student_id AND a.challenge_id=p.challenge_id
      WHERE p.challenge_id=? ORDER BY s.name`, target),
    achievements: await all(milestoneSql + ' WHERE a.challenge_id=? ORDER BY a.awarded_on DESC', target)
  }));
  route('PATCH', '/challenges/:id', academic, async ({ user, body, params: [target] }) => {
    const event = await record('challenges', target);
    requireVersion(event, body.version);
    const action = option(body.action, ['edit','complete','publish'], 'thao tác');
    if (action === 'edit') {
      if (event.state !== 'draft') conflict('Hoạt động đã kết thúc.');
      await run('UPDATE challenges SET title=?,description=?,event_on=?,version=version+1 WHERE id=?',
        str(body.title, 'tên hoạt động'), str(body.description, 'mô tả hoạt động', 1200), date(body.event_on), target);
    } else {
      const required = action === 'complete' ? 'draft' : 'completed';
      if (event.state !== required) conflict('Trạng thái hoạt động đã thay đổi.');
      if (action === 'complete' && (!await get('SELECT 1 FROM challenge_participants WHERE challenge_id=?', target) ||
        await get('SELECT 1 FROM challenge_participants WHERE challenge_id=? AND result IS NULL', target))) {
        conflict('Cần ghi kết quả cho toàn bộ người tham gia.');
      }
      await run('UPDATE challenges SET state=?,version=version+1 WHERE id=?', action === 'complete' ? 'completed' : 'published', target);
    }
    await audit(user, 'challenge.' + action, target);
    return await record('challenges', target);
  });
  route('POST', '/challenges/:id/participants', academic, async ({ user, body, params: [target] }) => {
    const event = await record('challenges', target);
    requireVersion(event, body.version);
    if (event.state !== 'draft') conflict('Danh sách đã chốt.');
    const student = (await record('students', studentKey(body.student_id))).id;
    const action = option(body.action, ['add','remove','result'], 'thao tác');
    if (action === 'add') {
      await run('INSERT INTO challenge_participants(challenge_id,student_id) VALUES (?,?) ON DUPLICATE KEY UPDATE student_id=student_id', target, student);
    } else {
      const participant = found(await get('SELECT * FROM challenge_participants WHERE challenge_id=? AND student_id=?', target, student));
      if (action === 'remove') {
        if (participant.result) conflict('Học viên đã được ghi kết quả.');
        await run('DELETE FROM challenge_participants WHERE challenge_id=? AND student_id=?', target, student);
      } else {
        const result = option(body.result, ['completed','absent'], 'kết quả');
        const note = str(body.note, 'ghi chú nội bộ', 1200, true);
        await run('UPDATE challenge_participants SET result=?,note=? WHERE challenge_id=? AND student_id=?', result, note, target, student);
      }
    }
    await run('UPDATE challenges SET version=version+1 WHERE id=?', target);
    await audit(user, 'challenge.participant.' + action, target + '/' + student);
    return { id: target };
  });
  route('POST', '/challenges/:id/achievements', academic, async ({ user, body, params: [target] }) => {
    const event = await record('challenges', target);
    if (event.state === 'draft') conflict('Hoàn tất hoạt động trước khi ghi thành tích.');
    const student = studentKey(body.student_id);
    const participant = found(await get('SELECT * FROM challenge_participants WHERE challenge_id=? AND student_id=?', target, student));
    if (participant.result !== 'completed') conflict('Học viên cần hoàn tất hoạt động để ghi thành tích.');
    const previous = await get('SELECT id FROM achievements WHERE challenge_id=? AND student_id=?', target, student);
    if (previous) conflict('Học viên đã có thành tích của hoạt động này.');
    const award = id();
    await run('INSERT INTO achievements VALUES (?,?,?,?,?,?,?,NULL)', award, student, target,
      str(body.title, 'tên thành tích'), str(body.milestone, 'cột mốc cá nhân', 600),
      str(body.evidence, 'minh chứng nội bộ', 1600), event.event_on);
    await audit(user, 'achievement.recorded', award);
    return create(award);
  });
  route('POST', '/achievements/:id/publish', academic, async ({ user, params: [target] }) => {
    const award = await record('achievements', target);
    if ((await record('challenges', award.challenge_id)).state !== 'published') conflict('Công bố hoạt động trước khi chia sẻ thành tích.');
    if (!award.published_at) {
      await run('UPDATE achievements SET published_at=? WHERE id=?', now(), target);
      await audit(user, 'achievement.published', target);
    }
    return { id: target };
  });

  const accessSql = `SELECT s.id,s.name,pa.verified_at,pa.revoked_at
    FROM student_guardians sg JOIN students s ON s.id=sg.student_id
    LEFT JOIN parent_access pa ON pa.guardian_id=sg.guardian_id AND pa.student_id=s.id`;
  route('GET', '/parent-access/:id', academic, async ({ params: [guardian] }) => ({
    guardian: await record('guardians', guardian),
    students: await all(accessSql + ' WHERE sg.guardian_id=? ORDER BY s.name', guardian),
    account: await get('SELECT u.email,u.state FROM users u JOIN parent_accounts p ON p.user_id=u.id WHERE p.guardian_id=?', guardian) || null
  }));
  route('POST', '/parent-access/:id/verify', academic, async ({ user, body, params: [guardian] }) => {
    const student = studentKey(body.student_id);
    if (body.confirmed !== true) bad('Xác nhận đã đối chiếu danh tính và quan hệ với học viên.');
    found(await get('SELECT 1 FROM student_guardians WHERE guardian_id=? AND student_id=?', guardian, student));
    await run(`INSERT INTO parent_access VALUES (?,?,?,?,NULL) AS incoming
      ON DUPLICATE KEY UPDATE verified_by=incoming.verified_by,verified_at=incoming.verified_at,revoked_at=NULL`,
      guardian, student, user.id, now());
    await audit(user, 'parent-access.verified', guardian + '/' + student);
    return { ok: true };
  });
  route('POST', '/parent-access/:id/revoke', academic, async ({ user, body, params: [guardian] }) => {
    const student = studentKey(body.student_id);
    const changed = await run('UPDATE parent_access SET revoked_at=? WHERE guardian_id=? AND student_id=? AND revoked_at IS NULL', now(), guardian, student);
    if (changed.changes) await audit(user, 'parent-access.revoked', guardian + '/' + student);
    return { ok: true };
  });
  route('POST', '/parent-access/:id/invite', academic, async ({ user, body, params: [guardian] }) => {
    const entry = await record('guardians', guardian);
    if (!await get(accessSql + ' WHERE sg.guardian_id=? AND pa.verified_at IS NOT NULL AND pa.revoked_at IS NULL LIMIT 1', guardian)) {
      conflict('Cần có ít nhất một liên kết đã xác minh trước khi mời.');
    }
    const address = email(body.email);
    const previous = await get('SELECT u.* FROM users u JOIN parent_accounts p ON p.user_id=u.id WHERE p.guardian_id=?', guardian);
    if (previous && (previous.state !== 'invited' || previous.email !== address)) conflict('Hồ sơ phụ huynh đã có tài khoản.');
    const target = previous?.id || id();
    if (!previous) {
      if (await get('SELECT id FROM users WHERE email=?', address)) conflict('Email đã được sử dụng.');
      await run("INSERT INTO users VALUES (?,?,?,'parent',NULL,'invited')", target, address, entry.name);
      await run('INSERT INTO parent_accounts VALUES (?,?)', guardian, target);
    }
    return reply({ invitePath: await issueInvitation(user, target) }, 201);
  });

  const parentChildren = `SELECT s.id,s.name FROM parent_accounts p
    JOIN parent_access a ON a.guardian_id=p.guardian_id AND a.revoked_at IS NULL
    JOIN student_guardians sg ON sg.guardian_id=a.guardian_id AND sg.student_id=a.student_id
    JOIN students s ON s.id=a.student_id WHERE p.user_id=?`;
  const parentStudent = async (user, student) => found(await get(parentChildren + ' AND s.id=?', user.id, student));
  route('GET', '/parent/students', parent, async ({ user, url }) =>
    listing(await all(parentChildren + ' ORDER BY s.name', user.id), url, row => row.name));
  route('GET', '/parent/students/:id', parent, async ({ user, params: [target] }) => {
    const student = await parentStudent(user, target);
    const reports = await all(`SELECT id,period,edition,published_at FROM parent_report_versions
      WHERE student_id=? AND state='published' ORDER BY period DESC,edition DESC LIMIT 25`, target);
    return {
      student, reports,
      schedule: await studentCalendar(target, vnBoundary(0), vnBoundary(15)),
      attendance: (await studentCalendar(target, vnBoundary(-30), vnBoundary(1))).filter(row => row.attendance),
      coaching_schedule: (await all(`SELECT starts,ends FROM coaching_sessions WHERE student_id=? AND state='scheduled'
        AND starts>=? AND starts<? ORDER BY starts`, target, vnBoundary(0), vnBoundary(15)))
        .map(row => ({ starts: vnTime(row.starts), ends: vnTime(row.ends) })),
      achievements: await all(`SELECT a.id,a.title,a.milestone,a.awarded_on,c.title AS challenge FROM achievements a
        JOIN challenges c ON c.id=a.challenge_id WHERE a.student_id=? AND a.published_at IS NOT NULL
        AND c.state='published' ORDER BY a.awarded_on DESC LIMIT 25`, target),
      challenges: await all(`SELECT c.id,c.title,c.description,c.event_on,p.result FROM challenge_participants p
        JOIN challenges c ON c.id=p.challenge_id WHERE p.student_id=? AND c.state='published'
        ORDER BY c.event_on DESC LIMIT 25`, target)
    };
  });
  route('GET', '/parent/students/:id/reports/:id', parent, async ({ user, params: [studentId, reportId] }) => {
    const student = await parentStudent(user, studentId);
    const row = found(await get(`SELECT id,period,edition,summary,snapshot,published_at FROM parent_report_versions
      WHERE id=? AND student_id=? AND state='published'`, reportId, studentId));
    return { ...reportView(row), student: student.name };
  });
}
