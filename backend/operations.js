import { hash, id, now, today, filterRows, someRow } from './db.js';

const hour = 3600000;
const audiences = {
  trial: ['teacher','admissions'],
  lesson: ['teacher','parent'],
  attendance: ['teacher','academic'],
  tuition: ['parent','finance'],
  report: ['parent']
};

export function registerOperations(store, api) {
  const { get, run, all, transaction } = store;
  const { route, audit, listing, record, found, reply, denied, conflict, bad, option, str, number,
    lessonTeacher, vnTime, roster } = api;
  const operators = ['ceo'];
  const accountSql = `SELECT p.user_id AS id FROM parent_accounts p JOIN users u ON u.id=p.user_id
    JOIN parent_access a ON a.guardian_id=p.guardian_id
    JOIN student_guardians sg ON sg.guardian_id=a.guardian_id AND sg.student_id=a.student_id
    WHERE a.student_id=? AND a.revoked_at IS NULL AND u.state='active' AND u.role='parent'`;
  const activeUsers = async role => await all("SELECT id FROM users WHERE role=? AND state='active'", role);
  const adjustTime = (time, hours) => new Date(Date.parse(time) + hours * hour).toISOString();
  const sandboxAvailable = async () => (await get("SELECT available FROM integration_settings WHERE provider='sandbox'")).available === 1;

  async function notificationCandidates() {
    const candidates = new Map();
    const previousWeek = adjustTime(now(), -168);
    const nextWeek = adjustTime(now(), 168);
    for (const policy of await all('SELECT * FROM notification_policies WHERE enabled=1')) {
      async function add(key, due, title, message, recipients, student = null) {
        for (const { id: recipient } of recipients) {
          if (!await get("SELECT 1 FROM users WHERE id=? AND state='active'", recipient)) continue;
          const eventKey = student ? key + '/' + student : key;
          candidates.set(JSON.stringify([policy.event_type, eventKey, recipient]), {
            type: policy.event_type, key: eventKey, recipient, student, channel: policy.channel, due, title, message
          });
        }
      }

      if (policy.event_type === 'trial') {
        const trials = await all(`SELECT tr.*,t.user_id,l.assigned FROM trials tr JOIN teachers t ON t.id=tr.teacher_id
          JOIN leads l ON l.id=tr.lead_id WHERE tr.status='scheduled' AND tr.starts BETWEEN ? AND ?`, now(), nextWeek);
        for (const trial of trials) {
          const staff = policy.audience === 'teacher' ? [{ id: trial.user_id }]
            : trial.assigned ? [{ id: trial.assigned }] : await activeUsers('admissions');
          await add(trial.id + '@' + trial.starts, adjustTime(trial.starts, -policy.hours), 'Lịch học thử',
            'Lịch học thử lúc ' + vnTime(trial.starts).replace('T',' ') + '. Kiểm tra mục Lịch học thử.', staff);
        }
      }

      if (policy.event_type === 'lesson' || policy.event_type === 'attendance') {
        const attendanceEvent = policy.event_type === 'attendance';
        const sessions = attendanceEvent
          ? await all("SELECT * FROM class_sessions WHERE status='scheduled' AND ends BETWEEN ? AND ?", previousWeek, now())
          : await all("SELECT * FROM class_sessions WHERE status='scheduled' AND starts BETWEEN ? AND ?", now(), nextWeek);
        for (const session of sessions) {
          const students = await roster(session.class_id, vnTime(session.starts).slice(0, 10));
          if (attendanceEvent && !await someRow(students, async row => !await get('SELECT 1 FROM attendance WHERE session_id=? AND student_id=?', session.id, row.id))) continue;
          const teacher = await lessonTeacher(session);
          const due = attendanceEvent ? adjustTime(session.ends, policy.hours) : adjustTime(session.starts, -policy.hours);
          const title = attendanceEvent ? 'Buổi học còn thiếu điểm danh' : 'Buổi học sắp diễn ra';
          const message = title + ' · ' + vnTime(session.starts).replace('T',' ') + '. Kiểm tra mục Lịch giảng dạy.';
          const key = session.id + '@' + session.starts;
          if (policy.audience === 'parent') {
            for (const { id: student } of students) await add(key, due, title, message, await all(accountSql, student), student);
          } else {
            const recipients = policy.audience === 'academic' ? await activeUsers('academic') : teacher ? [{ id: teacher.user_id }] : [];
            await add(key, due, title, message, recipients);
          }
        }
      }

      if (policy.event_type === 'tuition') {
        const invoices = await all(`SELECT i.*,e.student_id FROM invoices i JOIN enrollments e ON e.id=i.enrollment_id
          WHERE i.issued_on IS NOT NULL AND i.due_on>=? AND i.due_on<=?
          AND i.amount>(SELECT COALESCE(SUM(amount),0) FROM payments WHERE invoice_id=i.id)`, today(), vnTime(nextWeek).slice(0, 10));
        for (const invoice of invoices) {
          const due = adjustTime(new Date(invoice.due_on + 'T09:00:00+07:00').toISOString(), -policy.hours);
          const title = 'Học phí đến hạn';
          const message = 'Kỳ ' + invoice.period + ' có học phí đến hạn ngày ' + invoice.due_on + '.';
          const recipients = policy.audience === 'parent' ? await all(accountSql, invoice.student_id) : await activeUsers('finance');
          await add(invoice.id, due, title, message, recipients, policy.audience === 'parent' ? invoice.student_id : null);
        }
      }

      if (policy.event_type === 'report') {
        for (const report of await all("SELECT * FROM parent_report_versions WHERE state='published' AND published_at>=?", previousWeek)) {
          await add(report.id, adjustTime(report.published_at, policy.hours), 'Báo cáo đã công bố',
            'Báo cáo kỳ ' + report.period + ' · Bản ' + report.edition + ' đã có trong cổng phụ huynh.',
            await all(accountSql, report.student_id), report.student_id);
        }
      }
    }
    return candidates;
  }

  async function refreshNotifications() {
    const candidates = await notificationCandidates();
    let created = 0;
    for (const job of candidates.values()) {
      const previous = await get('SELECT * FROM notification_jobs WHERE event_type=? AND event_key=? AND recipient=?', job.type, job.key, job.recipient);
      if (!previous) {
        await run(`INSERT INTO notification_jobs(id,event_type,event_key,recipient,student_id,channel,due_at,title,message,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?)`, id(), job.type, job.key, job.recipient, job.student, job.channel, job.due, job.title, job.message, now());
        created++;
      } else if (previous.state !== 'sent') {
        const state = previous.state === 'cancelled' ? 'queued' : previous.state;
        await run('UPDATE notification_jobs SET channel=?,due_at=?,title=?,message=?,state=? WHERE id=?',
          job.channel, job.due, job.title, job.message, state, previous.id);
      }
    }
    for (const row of await all("SELECT id,event_type,event_key,recipient FROM notification_jobs WHERE state IN ('queued','failed')")) {
      if (!candidates.has(JSON.stringify([row.event_type, row.event_key, row.recipient]))) {
        await run("UPDATE notification_jobs SET state='cancelled',updated_at=? WHERE id=?", now(), row.id);
      }
    }
    return created;
  }

  async function deliver(job) {
    const failed = job.channel === 'sandbox' && !await sandboxAvailable();
    const state = failed ? 'failed' : 'sent';
    const error = failed ? 'Kênh thử nghiệm đang gián đoạn.' : null;
    await run('UPDATE notification_jobs SET state=?,last_error=?,attempts=attempts+1,updated_at=? WHERE id=?', state, error, now(), job.id);
    await run('INSERT INTO notification_attempts(job_id,outcome,reason,at) VALUES (?,?,?,?)', job.id, state, error, now());
    return state;
  }

  async function processNotifications() {
    const created = await refreshNotifications();
    const result = { created, sent: 0, failed: 0 };
    for (const job of await all("SELECT * FROM notification_jobs WHERE state='queued' AND due_at<=? ORDER BY due_at,id LIMIT 100", now())) {
      result[(await deliver(job))]++;
    }
    return result;
  }

  route('GET', '/notification-policies', operators, async () => ({ items: await all('SELECT * FROM notification_policies ORDER BY event_type') }));
  route('PATCH', '/notification-policies/:id', operators, async ({ body, user, params: [target] }) => {
    const type = option(target, Object.keys(audiences), 'sự kiện');
    const audience = option(body.audience, audiences[type], 'người nhận');
    const channel = option(body.channel, ['inbox','sandbox'], 'kênh');
    if (typeof body.enabled !== 'boolean') bad('Chọn trạng thái quy tắc.');
    const hours = number(body.hours, 0, type === 'report' ? 144 : 168, 'số giờ');
    await run('UPDATE notification_policies SET audience=?,channel=?,enabled=?,hours=? WHERE event_type=?',
      audience, channel, Number(body.enabled), hours, type);
    await audit(user, 'notification.policy', type);
    return { ok: true };
  });
  route('GET', '/notification-jobs', operators, async ({ url }) => {
    const rows = await all('SELECT j.*,u.name AS recipient_name FROM notification_jobs j JOIN users u ON u.id=j.recipient ORDER BY updated_at DESC,id');
    const state = url.searchParams.get('state');
    if (state) option(state, ['queued','sent','failed','cancelled'], 'trạng thái');
    return listing(rows.filter(row => !state || row.state === state), url, row => row.title + ' ' + row.recipient_name);
  });
  route('GET', '/notification-jobs/:id', operators, async ({ params: [target] }) => ({
    ...await record('notification_jobs', target), history: await all('SELECT outcome,reason,at FROM notification_attempts WHERE job_id=? ORDER BY id DESC', target)
  }));
  route('POST', '/notification-jobs/process', operators, async ({ user }) => {
    const result = await processNotifications();
    await audit(user, 'notification.processed', 'queue');
    return result;
  });
  route('POST', '/notification-jobs/:id/retry', operators, async ({ user, params: [target] }) => {
    await refreshNotifications();
    const job = await record('notification_jobs', target);
    if (job.state === 'sent') return job;
    if (job.state !== 'failed' || job.due_at > now()) conflict('Thông báo chưa đủ điều kiện thử lại.');
    await deliver(job);
    await audit(user, 'notification.retried', target);
    return await record('notification_jobs', target);
  });

  const inboxRoles = ['admin','ceo','academic','admissions','finance','teacher','parent'];
  const inboxVisible = async (row, user) => row.channel === 'inbox' && row.state === 'sent' && row.recipient === user.id &&
    (user.role !== 'parent' || row.student_id && (await all(accountSql, row.student_id)).some(parent => parent.id === user.id));
  const inboxView = ({ id, title, message, due_at, read_at }) => ({ id, title, message, due_at, read_at });
  route('GET', '/inbox', inboxRoles, async ({ user, url }) => {
    const rows = await all("SELECT * FROM notification_jobs WHERE recipient=? AND channel='inbox' AND state='sent' ORDER BY due_at DESC,id", user.id);
    return listing((await filterRows(rows, row => inboxVisible(row, user))).map(inboxView), url, row => row.title);
  });
  route('POST', '/inbox/:id/read', inboxRoles, async ({ user, params: [target] }) => {
    const row = await record('notification_jobs', target);
    if (!await inboxVisible(row, user)) denied();
    await run('UPDATE notification_jobs SET read_at=COALESCE(read_at,?) WHERE id=?', now(), target);
    return { ok: true };
  });

  async function calendarPayload(source) {
    const session = found(await get(`SELECT cs.id,cs.starts,cs.ends,cs.status,c.name AS class_name FROM class_sessions cs
      JOIN classes c ON c.id=cs.class_id WHERE cs.id=?`, source));
    return JSON.stringify({ id: session.id, starts: session.starts, ends: session.ends,
      status: session.status === 'cancelled' ? 'cancelled' : 'scheduled', title: session.class_name });
  }

  async function sync(event) {
    const payload = await calendarPayload(event.source_id);
    const confirm = await get('SELECT * FROM sandbox_calendar WHERE source_id=?', event.source_id);
    if (event.state === 'synced' && confirm?.event_id === event.id && payload === event.payload) return event;
    let state = 'synced';
    let reason = null;
    let providerEvent = null;
    if (payload !== event.payload) {
      state = 'superseded';
      reason = 'Lịch nguồn đã thay đổi. Hãy gửi phiên bản hiện tại.';
    } else if (!await sandboxAvailable()) {
      state = 'failed';
      reason = 'Nhà cung cấp thử nghiệm đang gián đoạn.';
    } else {
      providerEvent = 'sandbox-' + event.source_id;
      await run(`INSERT INTO sandbox_calendar VALUES (?,?,?,?,?) AS incoming
        ON DUPLICATE KEY UPDATE event_id=incoming.event_id,payload=incoming.payload,confirmed_at=incoming.confirmed_at`,
        event.source_id, event.id, providerEvent, payload, now());
    }
    await run('UPDATE integration_events SET state=?,attempts=attempts+1,last_error=?,updated_at=? WHERE id=?', state, reason, now(), event.id);
    await run('INSERT INTO integration_attempts(event_id,outcome,reason,provider_event_id,at) VALUES (?,?,?,?,?)',
      event.id, state, reason, providerEvent, now());
    return await record('integration_events', event.id);
  }

  route('GET', '/integrations', operators, async ({ url }) => {
    const rows = await all(`SELECT id,source_id,state,attempts,last_error,updated_at FROM integration_events ORDER BY updated_at DESC,id`);
    return { ...listing(rows, url, row => row.source_id), available: await sandboxAvailable() };
  });
  route('GET', '/integrations/calendar-sources', operators, async ({ url }) => {
    const rows = await all(`SELECT cs.id,cs.starts,cs.status,c.name FROM class_sessions cs JOIN classes c ON c.id=cs.class_id
      WHERE cs.starts>=? ORDER BY cs.starts DESC,cs.id`, adjustTime(now(), -720));
    return listing(rows, url, row => row.name);
  });
  route('GET', '/integrations/:id', operators, async ({ params: [target] }) => {
    const event = await record('integration_events', target);
    const receipt = await get('SELECT provider_event_id,at AS confirmed_at FROM integration_attempts WHERE event_id=? AND provider_event_id IS NOT NULL ORDER BY id DESC LIMIT 1', target);
    return {
      ...event, payload: JSON.parse(event.payload), confirmation: receipt || null,
      current: event.payload === await calendarPayload(event.source_id),
      history: await all('SELECT outcome,reason,at FROM integration_attempts WHERE event_id=? ORDER BY id DESC', target)
    };
  });
  route('PATCH', '/integrations/sandbox', operators, async ({ user, body }) => {
    if (typeof body.available !== 'boolean') bad('Chọn trạng thái môi trường thử nghiệm.');
    await run("UPDATE integration_settings SET available=? WHERE provider='sandbox'", Number(body.available));
    await audit(user, 'integration.sandbox', 'sandbox');
    return { ok: true };
  });
  route('POST', '/integrations/calendar', operators, async ({ user, body }) => {
    const source = str(body.source_id, 'buổi học');
    const payload = await calendarPayload(source);
    const fingerprint = hash(payload);
    const previous = await get("SELECT * FROM integration_events WHERE provider='sandbox' AND kind='calendar' AND source_id=? AND fingerprint=?", source, fingerprint);
    if (previous) return await sync(previous);
    const event = id();
    await run(`INSERT INTO integration_events(id,provider,kind,source_id,fingerprint,payload,actor,updated_at)
      VALUES (?,'sandbox','calendar',?,?,?,?,?)`, event, source, fingerprint, payload, user.id, now());
    await audit(user, 'integration.calendar', event);
    return reply(await sync(await record('integration_events', event)), 201);
  });
  route('POST', '/integrations/:id/retry', operators, async ({ user, params: [target] }) => {
    const result = await sync(await record('integration_events', target));
    await audit(user, 'integration.retried', target);
    return result;
  });

  return async () => await transaction(processNotifications);
}
