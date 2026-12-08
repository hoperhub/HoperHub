import { createHash } from 'node:crypto';

export const prefix = 'e77945bc-d318-4593-98af-';
export const id = (group, index) => prefix + String(group * 10000 + index).padStart(12, '0');
export const hash = value => createHash('sha256').update(value).digest();
export const shift = (day, offset) =>
  new Date(Date.parse(day + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
const weekday = day => new Date(day + 'T00:00:00Z').getUTCDay() || 7;
const utc = (day, hour) => new Date(Date.parse(day + 'T00:00:00+07:00') + hour * 3600000)
  .toISOString().slice(0, 23).replace('T', ' ');
const label = n => String(n + 1).padStart(2, '0');

const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ'];
const givenNames = [
  'Minh An', 'Gia Hân', 'Tuấn Kiệt', 'Bảo Ngọc', 'Ngọc Linh', 'Khánh Duy', 'Hà My', 'Anh Quân', 'Phương Vy', 'Hoài Nam',
  'Minh Châu', 'Quang Huy', 'Thảo Nhi', 'Đức Anh', 'Tú Anh', 'Thanh Tâm', 'Nhật Minh', 'Uyên Chi', 'Trọng Nghĩa', 'Lan Anh',
  'Thiên Phúc', 'Mai Phương', 'Thùy Dương', 'Gia Bảo', 'Đan Vy', 'Quốc Bảo', 'Yến Nhi', 'Phúc Khang', 'Ánh Dương', 'Hoàng Long',
];
const learnerName = i => '[Demo] ' + surnames[i % 10] + ' ' + givenNames[i];
const parentName = i => '[Demo] ' + surnames[i % 10] + ' ' + ['Hồng Mai', 'Văn Tùng', 'Thu Hà'][Math.floor(i / 10)];
const parentEmail = i => 'full-demo-parent-' + label(i) + '@example.test';
const teacherNames = ['Hải Yến', 'Đức Hưng', 'Thu Trang', 'Mai Anh', 'Quang Vinh', 'Ngọc Anh', 'Thanh Hà', 'Minh Phương'];
const levelCodes = ['A1', 'A2', 'B1', 'B2'];
const programId = i => id(1, i % 2);
const levelId = i => id(2, (i % 2) * 4 + Math.floor(i / 2) % 4);
const teacherIndex = i => i % 7;
const studentClass = i => i % 10;

export async function loadFixtures(seed, { day, ceo, admissions, passwordHash }) {
  const { insert, related } = seed;
  const begin = shift(day, -42);
  const timezone = 'Asia/Ho_Chi_Minh';
  const historyAt = utc(shift(day, -16), 16);
  const actor = ceo;
  const finance = id(3, 8);
  const academicEvent = (tableId, target, action, details, time = historyAt) => related('academic_events',
    { target_type: target, target_id: tableId, action, actor_id: actor, details: JSON.stringify(details), created_at: time });
  const financeEvent = (tableId, target, action, time, details = {}) => related('finance_events',
    { target_type: target, target_id: tableId, actor_id: finance, action, details: JSON.stringify(details), created_at: time });

  for (const [i, name] of ['Tiếng Anh nền tảng', 'Tiếng Anh ứng dụng'].entries()) {
    const code = 'full-demo-' + (i + 1);
    await insert('programs', { id: id(1, i), code, slug: code, name_vi: '[Demo] ' + name,
      name_en: i ? '[Demo] Applied English' : '[Demo] English Foundations', published_at: day + ' 12:00:00' });
    for (const [index, code] of levelCodes.entries()) {
      await insert('levels', { id: id(2, i * 4 + index), program_id: id(1, i), code, label: code });
    }
  }

  for (let i = 0; i <= teacherNames.length; i++) {
    const isFinance = i === teacherNames.length;
    const archived = i === 7;
    const name = '[Demo] ' + (isFinance ? 'Lê Ngọc Thư' : surnames[i] + ' ' + teacherNames[i]);
    const userId = id(3, i);
    await insert('users', { id: userId, email: 'full-demo-' + (isFinance ? 'finance' : 'teacher-' + label(i)) + '@example.test',
      display_name: name, password_hash: passwordHash, role_id: isFinance ? 'finance' : 'teacher', status: archived ? 'locked' : 'active' });
    if (isFinance) continue;
    await insert('teachers', { id: id(4, i), user_id: userId, display_name: name,
      state: archived ? 'archived' : 'active', skills: JSON.stringify([levelCodes[i % 4], levelCodes[(i + 1) % 4]]) });
    if (archived) continue;
    for (let weekday = 1; weekday <= 7; weekday++) {
      await insert('teacher_availability', { id: id(5, i * 7 + weekday), teacher_id: id(4, i),
        timezone, weekday, start_minute: 9 * 60, end_minute: 21 * 60, valid_from: begin });
    }
  }

  for (let i = 0; i < 10; i++) {
    const classId = id(6, i);
    const teacherId = id(4, teacherIndex(i));
    await insert('classes', { id: classId, program_id: programId(i), level_id: levelId(i),
      name: '[Demo] ' + levelCodes[Math.floor(i / 2) % 4] + ' · Nhóm ' + label(i),
      kind: 'GROUP', capacity: 8, state: i === 9 ? 'archived' : 'active' });
    if (await insert('teacher_assignments', { id: id(7, i), class_id: classId, teacher_id: teacherId,
      from_on: begin, to_on: i === 9 ? shift(day, -2) : null })) {
      await academicEvent(classId, 'class', 'assignment', { id: id(7, i), teacher_id: teacherId, starts: begin }, utc(begin, 9));
    }
  }

  for (let i = 0; i < 30; i++) {
    const student = id(8, i);
    const guardian = id(9, i);
    const link = id(10, i);
    const birthYear = Number(day.slice(0, 4)) - (i < 15 ? 13 + i % 5 : i < 25 ? 19 + i % 4 : 25 + i % 9);
    await insert('students', { id: student, name: learnerName(i), birth_date: birthYear + '-06-15',
      level_id: levelId(studentClass(i)), owner_id: admissions });
    await insert('guardians', { id: guardian, name: parentName(i), email: parentEmail(i), owner_id: admissions });
    if (await insert('student_guardians', { id: link, student_id: student, guardian_id: guardian,
      relationship: i < 15 ? 'parent' : 'emergency contact', is_primary: 1, linked_at: historyAt })) {
      await related('student_guardian_events', { link_id: link, actor_id: actor, action: 'linked_primary', created_at: historyAt });
    }
  }

  const pipeline = ['NEW', 'CONTACTED', 'TRIAL_SCHEDULED', 'TRIAL_ATTENDED', 'ENROLLED', 'LOST', 'NO_SHOW'];
  for (let i = 0; i < 20; i++) {
    const status = pipeline[i % pipeline.length];
    const enrolled = status === 'ENROLLED';
    const scheduled = status === 'TRIAL_SCHEDULED';
    const visited = i === 4;
    const lead = id(11, i);
    const trial = id(12, i);
    const createdAt = utc(shift(day, -24), 10);
    const teacher = id(3, teacherIndex(i));
    const trialDay = shift(day, scheduled ? 2 + i : -21 + i % 5);
    const starts = utc(trialDay, 10 + Math.floor(i / 7));
    const ends = utc(trialDay, 11 + Math.floor(i / 7));
    const inserted = await insert('leads', { id: lead, reference: 'TR-' + lead, program_id: programId(studentClass(i)),
      contact_name: parentName(i), channel: enrolled ? parentEmail(i) : 'full-demo-lead-' + label(i) + '@example.test',
      learner_name: learnerName(i), owner_id: status === 'NEW' ? null : admissions,
      source: visited ? 'WEBSITE' : 'MANUAL', locale: 'vi', status, created_at: createdAt,
      consent_version: visited ? 'trial-demo-v1' : null, consented_at: visited ? createdAt : null,
      intake_key_hash: visited ? hash(lead + ':intake') : null, intake_fingerprint: visited ? hash(lead + ':intake-demo') : null });
    const event = (kind, from, to, time, note = null, details = null) => inserted && related('lead_events',
      { lead_id: lead, actor_id: admissions, kind, from_status: from, to_status: to,
        note, details: details && JSON.stringify(details), created_at: time });
    if (!visited) await event('lead.created', null, 'NEW', createdAt);
    if (status !== 'NEW') {
      await event('lead.assigned', null, null, createdAt, null, { from: null, to: admissions });
      await event('lead.status', 'NEW', 'CONTACTED', utc(shift(day, -23), 10));
      await event('lead.consultation', null, null, utc(shift(day, -23), 10), '[Demo] Đã trao đổi về mục tiêu học tiếng Anh.');
    }
    if (status === 'LOST') await event('lead.status', 'CONTACTED', 'LOST', historyAt, '[Demo] Chưa sắp xếp được thời gian.');
    if (scheduled || enrolled || ['TRIAL_ATTENDED', 'NO_SHOW'].includes(status)) {
      const outcome = status === 'NO_SHOW' ? 'absent' : scheduled ? 'scheduled' : 'completed';
      await insert('trials', { id: trial, lead_id: lead, teacher_id: teacher, starts_at: starts, ends_at: ends,
        status: outcome, created_by: admissions, request_key: hash(trial + ':create'), fingerprint: hash(trial + ':demo'),
        outcome: outcome === 'completed' ? '[Demo] Đã học thử và đánh giá đầu vào.' : null, version: scheduled ? 1 : 2 });
      await event('trial.scheduled', 'CONTACTED', 'TRIAL_SCHEDULED', utc(shift(day, -22), 10), null,
        { id: trial, teacher_id: teacher, starts, ends });
      if (!scheduled) await event(outcome === 'absent' ? 'trial.absent' : 'trial.complete',
        'TRIAL_SCHEDULED', enrolled ? 'TRIAL_ATTENDED' : status, ends, null, { id: trial });
    }
    if (enrolled) {
      await insert('lead_people', { lead_id: lead, student_id: id(8, i), guardian_id: id(9, i), link_id: id(10, i),
        actor_id: admissions, fingerprint: hash(lead + ':convert'), created_at: historyAt }, ['lead_id']);
      await event('lead.people_linked', null, null, historyAt, null, { student_id: id(8, i), guardian_id: id(9, i) });
      await event('lead.enrolled', 'TRIAL_ATTENDED', 'ENROLLED', historyAt, null,
        { enrollment_id: id(13, i), class_id: id(6, studentClass(i)) });
    }
  }

  const roster = [];
  async function enrollment(i, index, cls, starts, ends, state, lead = null) {
    const enrollmentId = id(13, index);
    const membership = id(14, index);
    await insert('enrollments', { id: enrollmentId, student_id: id(8, i), program_id: programId(cls),
      lead_id: lead, start_on: starts, end_on: ends, state });
    if (await insert('memberships', { id: membership, enrollment_id: enrollmentId, class_id: id(6, cls), from_on: starts, to_on: ends })) {
      await academicEvent(enrollmentId, 'enrollment', 'placement',
        { id: membership, class_id: id(6, cls), from_on: starts }, utc(starts, 9));
    }
    roster.push({ student: id(8, i), cls, starts, ends });
  }
  for (let i = 0; i < 30; i++) {
    const cls = studentClass(i);
    const converted = i < 20 && pipeline[i % 7] === 'ENROLLED';
    const ended = cls === 9 || i === 17 || i === 18;
    await enrollment(i, i, cls, i === 0 ? shift(day, -5) : converted ? shift(day, -16) : begin,
      ended ? shift(day, -2) : null, ended ? i === 18 ? 'withdrawn' : 'completed' : 'active', converted ? id(11, i) : null);
  }
  await enrollment(0, 30, 1, begin, shift(day, -5), 'completed');

  const marks = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];
  for (let i = 0; i < 10; i++) {
    const first = shift(day, -12 + i % 3);
    const last = shift(first, i === 9 ? 7 : 21);
    const hour = 17 + Math.floor(i / 7);
    const classId = id(6, i);
    const scheduleId = id(15, i);
    await insert('class_schedules', { id: scheduleId, class_id: classId, starts_on: first, through_on: last, timezone,
      rules: JSON.stringify([{ weekday: weekday(first), time: hour + ':00', duration_minutes: 60 }]) });
    const weeks = i === 9 ? 2 : 4;
    for (let week = 0; week < weeks; week++) {
      const sessionDay = shift(first, week * 7);
      const starts = utc(sessionDay, hour);
      const ends = utc(sessionDay, hour + 1);
      const session = id(16, i * 4 + week);
      const state = week < 2 ? 'completed' : week === 2 && i % 3 === 0 ? 'cancelled' : 'scheduled';
      await insert('class_sessions', { id: session, class_id: classId, schedule_id: scheduleId,
        teacher_id: id(4, teacherIndex(i)), teacher_user_id: id(3, teacherIndex(i)),
        starts_at: starts, ends_at: ends, state, version: state === 'completed' ? 3 : state === 'cancelled' ? 2 : 1 });
      if (state !== 'completed') continue;
      const entries = roster.filter(row => row.cls === i && row.starts <= sessionDay && (!row.ends || row.ends > sessionDay))
        .map((row, index) => ({ student_id: row.student, status: marks[(i + week + index) % marks.length] }));
      for (const entry of entries) await insert('attendance', { session_id: session, ...entry }, ['session_id', 'student_id']);
      const note = '[Demo] Luyện phản xạ nói và ghi chú tiến độ buổi học.';
      if (await insert('lesson_notes', { session_id: session, body: note }, ['session_id'])) {
        await academicEvent(session, 'session', 'attendance', { before: [], after: entries }, ends);
        await academicEvent(session, 'session', 'lesson_note', { before: null, after: note }, ends);
      }
    }
  }

  const plans = [
    { currency: 'VND', total: '2400000.00', partial: '900000.00', remaining: '1500000.00' },
    { currency: 'USD', total: '120.00', partial: '45.00', remaining: '75.00' },
  ];
  const period = shift(day, -3).slice(0, 7);
  for (let p = 0; p < 2; p++) {
    for (const [j, plan] of plans.entries()) {
      const planId = id(17, p * 2 + j);
      if (await insert('tuition_plans', { id: planId, program_id: id(1, p), currency: plan.currency,
        amount: plan.total, valid_from: period + '-01' })) {
        await financeEvent(planId, 'plan', 'created', utc(period + '-01', 9), { amount: plan.total, currency: plan.currency });
      }
    }
  }
  const invoiceStudents = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12];
  for (const [index, i] of invoiceStudents.entries()) {
    const kind = index % 4;
    const planIndex = Math.floor(index / 4) % 2;
    const plan = plans[planIndex];
    const planId = id(17, (studentClass(i) % 2) * 2 + planIndex);
    const invoice = id(18, index);
    const issueDay = [0, 4, 11, 18].includes(i) ? [shift(day, -5), period + '-01'].sort().at(-1) : shift(day, -3);
    const issuedAt = utc(issueDay, 9);
    const dueOn = kind === 3 ? shift(day, -1) : shift(day, 14);
    if (await insert('invoices', { id: invoice, enrollment_id: id(13, i), period, due_on: dueOn,
      currency: plan.currency, total: plan.total, number: 'INV-' + invoice, issued_at: issuedAt, created_at: issuedAt })) {
      await financeEvent(invoice, 'invoice', 'drafted', issuedAt, { plan_id: planId, amount: plan.total, period });
      await financeEvent(invoice, 'invoice', 'issued', issuedAt);
    }
    await insert('invoice_items', { id: id(19, index), invoice_id: invoice, tuition_plan_id: planId,
      kind: 'TUITION', description: '[Demo] Học phí khóa tiếng Anh', amount: plan.total });
    const payments = kind === 2 ? [plan.partial, plan.remaining] : kind === 1 ? [plan.partial] : index === 0 ? [plan.partial] : [];
    for (const [j, amount] of payments.entries()) {
      const number = index * 2 + j;
      const payment = id(20, number);
      const batch = id(22, number);
      const receivedOn = shift(day, -2 + j);
      const time = utc(receivedOn, 13);
      const confirmed = index !== 0;
      if (await insert('payments', { id: payment, payer_guardian_id: id(9, i), payer_name: parentName(i),
        amount, currency: plan.currency, method: j ? 'transfer' : 'cash', reference: j ? 'DEMO-' + payment : null,
        received_on: receivedOn, created_by: finance, created_at: time,
        confirmed_by: confirmed ? finance : null, confirmed_at: confirmed ? time : null })) {
        await financeEvent(payment, 'payment', 'recorded', time, { amount, currency: plan.currency, received_on: receivedOn });
        if (confirmed) await financeEvent(payment, 'payment', 'confirmed', time);
      }
      if (confirmed && await insert('payment_allocations', { id: id(21, number), payment_id: payment,
        invoice_id: invoice, batch_id: batch, amount, created_by: finance, created_at: time })) {
        await financeEvent(invoice, 'invoice', 'payment_allocated', time, { batch_id: batch, payment_id: payment, amount });
        await financeEvent(payment, 'payment', 'allocated', time, { batch_id: batch, items: [{ invoice_id: invoice, amount }] });
      }
    }
  }
}
