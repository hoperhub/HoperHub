import assert from 'node:assert/strict';
import { id } from './demo-fixtures.mjs';

export async function verifyFixtures(rows, scope, day) {
  async function count(sql, args = [scope]) {
    return (await rows(sql, args))[0].n;
  }
  async function zero(label, sql, args) {
    assert.ok(await count(sql, args) === 0, label);
  }

  assert.equal(await count(`SELECT COUNT(*) n FROM students s JOIN student_guardians sg
    ON sg.student_id=s.id AND sg.is_primary AND sg.ended_at IS NULL
    JOIN guardians g ON g.id=sg.guardian_id WHERE s.id LIKE ? AND g.id LIKE ?`, [scope, scope]), 30);
  const classes = await rows(`SELECT c.id, c.state, COUNT(DISTINCT m.enrollment_id) AS roster,
    COUNT(DISTINCT a.teacher_id) AS teachers FROM classes c
    JOIN levels l ON l.id=c.level_id AND l.program_id=c.program_id
    LEFT JOIN memberships m ON c.id=m.class_id JOIN enrollments e ON m.enrollment_id=e.id AND e.program_id=c.program_id
    LEFT JOIN teacher_assignments a ON a.class_id=c.id JOIN teachers t ON t.id=a.teacher_id AND t.state='active'
    WHERE c.id LIKE ? GROUP BY c.id, c.state, c.capacity HAVING roster BETWEEN 1 AND c.capacity AND teachers=1`, [scope]);
  assert.equal(classes.length, 10, 'Expected 10 valid class rosters and teacher assignments');
  assert.equal(await count(`SELECT COUNT(*) n FROM enrollments old JOIN enrollments current
    ON current.student_id=old.student_id AND current.start_on=old.end_on AND current.program_id<>old.program_id
    WHERE old.student_id=? AND old.state='completed' AND current.state='active'`, [id(8, 0)]), 1);
  const crm = await rows('SELECT status, COUNT(*) AS total FROM leads WHERE id LIKE ? GROUP BY status ORDER BY status', [scope]);
  assert.equal(crm.length, 7, 'Expected seven CRM statuses');
  assert.equal(crm.reduce((total, item) => total + item.total, 0), 20);
  assert.equal(await count(`SELECT COUNT(*) n FROM leads l JOIN lead_people lp ON lp.lead_id=l.id
    JOIN enrollments e ON e.lead_id=l.id AND e.student_id=lp.student_id AND e.program_id=l.program_id
    JOIN trials t ON t.lead_id=l.id AND t.status='completed'
    WHERE l.id LIKE ? AND l.status='ENROLLED'`), 3);

  await zero('Session dates, schedule or teacher assignment are inconsistent', `SELECT COUNT(*) n FROM class_sessions s
    JOIN class_schedules sch ON sch.id=s.schedule_id AND sch.class_id=s.class_id
    WHERE s.id LIKE ? AND (DATE(s.starts_at + INTERVAL 7 HOUR) NOT BETWEEN sch.starts_on AND sch.through_on
      OR NOT EXISTS (SELECT 1 FROM teacher_assignments a WHERE a.class_id=s.class_id AND a.teacher_id=s.teacher_id
        AND a.from_on<=DATE(s.starts_at + INTERVAL 7 HOUR) AND (a.to_on IS NULL OR a.to_on>DATE(s.starts_at + INTERVAL 7 HOUR)))
      OR NOT EXISTS (SELECT 1 FROM teacher_availability av WHERE av.teacher_id=s.teacher_id
        AND av.weekday=WEEKDAY(s.starts_at + INTERVAL 7 HOUR)+1 AND av.superseded_at IS NULL
        AND av.valid_from<=DATE(s.starts_at + INTERVAL 7 HOUR)
        AND (av.valid_to IS NULL OR av.valid_to>DATE(s.starts_at + INTERVAL 7 HOUR))
        AND av.start_minute<=TIME_TO_SEC(TIME(s.starts_at + INTERVAL 7 HOUR))/60
        AND av.end_minute>=TIME_TO_SEC(TIME(s.ends_at + INTERVAL 7 HOUR))/60))`);
  await zero('Class session overlap', `SELECT COUNT(*) n FROM class_sessions s JOIN class_sessions other
    ON other.id<>s.id AND (other.class_id=s.class_id OR other.teacher_id=s.teacher_id OR other.teacher_user_id=s.teacher_user_id)
    AND other.starts_at<s.ends_at AND other.ends_at>s.starts_at
    WHERE s.id LIKE ? AND s.state<>'cancelled' AND other.state<>'cancelled'`);
  await zero('Trial overlap', `SELECT COUNT(*) n FROM trials t
    WHERE t.id LIKE ? AND t.status<>'cancelled' AND (
      EXISTS (SELECT 1 FROM trials other WHERE other.id<>t.id AND other.teacher_id=t.teacher_id AND other.status<>'cancelled'
        AND other.starts_at<t.ends_at AND other.ends_at>t.starts_at)
      OR EXISTS (SELECT 1 FROM class_sessions s WHERE s.teacher_user_id=t.teacher_id AND s.state<>'cancelled'
        AND s.starts_at<t.ends_at AND s.ends_at>t.starts_at))`);
  await zero('Attendance outside a completed session roster', `SELECT COUNT(*) n FROM attendance a
    JOIN class_sessions s ON s.id=a.session_id WHERE s.id LIKE ? AND
    (s.state<>'completed' OR s.ends_at>UTC_TIMESTAMP() OR NOT EXISTS (
      SELECT 1 FROM memberships m JOIN enrollments e ON e.id=m.enrollment_id
      WHERE m.class_id=s.class_id AND e.student_id=a.student_id
      AND m.from_on<=DATE(s.starts_at + INTERVAL 7 HOUR) AND (m.to_on IS NULL OR m.to_on>DATE(s.starts_at + INTERVAL 7 HOUR))
      AND e.start_on<=DATE(s.starts_at + INTERVAL 7 HOUR) AND (e.end_on IS NULL OR e.end_on>DATE(s.starts_at + INTERVAL 7 HOUR))))`);
  const attendance = await rows('SELECT status, COUNT(*) AS total FROM attendance WHERE session_id LIKE ? GROUP BY status ORDER BY status', [scope]);
  assert.equal(attendance.length, 4, 'Expected four attendance statuses');

  await zero('Invoice items do not reconcile', `SELECT COUNT(*) n FROM invoices i WHERE i.id LIKE ? AND
    (i.issued_at IS NULL OR i.total <> COALESCE((SELECT SUM(amount) FROM invoice_items WHERE invoice_id=i.id),0)
      OR NOT EXISTS (SELECT 1 FROM invoice_items it JOIN tuition_plans tp ON it.tuition_plan_id=tp.id
        JOIN enrollments e ON e.id=i.enrollment_id AND e.program_id=tp.program_id
        WHERE it.invoice_id=i.id AND it.kind='TUITION' AND tp.currency=i.currency AND tp.amount=it.amount))`);
  await zero('Payment allocation uses another currency or an unconfirmed payment', `SELECT COUNT(*) n FROM payment_allocations a
    JOIN payments p ON p.id=a.payment_id JOIN invoices i ON i.id=a.invoice_id
    WHERE (p.id LIKE ? OR i.id LIKE ?) AND (p.confirmed_at IS NULL OR a.created_at<p.confirmed_at
      OR i.issued_at IS NULL OR a.created_at<i.issued_at OR p.currency<>i.currency)`, [scope, scope]);
  await zero('Payment over-allocated', `SELECT COUNT(*) n FROM payments p WHERE p.id LIKE ? AND p.amount <
    COALESCE((SELECT SUM(amount) FROM payment_allocations WHERE payment_id=p.id),0)`);
  const balances = await rows(`SELECT i.currency,
    CASE WHEN COALESCE(SUM(a.amount),0)>i.total THEN 'OVER_ALLOCATED'
      WHEN i.total=SUM(a.amount) THEN 'PAID'
      WHEN i.due_on<? THEN 'OVERDUE'
      WHEN SUM(a.amount)>0 THEN 'PARTIALLY_PAID' ELSE 'UNPAID' END AS balance
    FROM invoices i LEFT JOIN payment_allocations a ON a.invoice_id=i.id WHERE i.id LIKE ?
    GROUP BY i.id,i.currency,i.total,i.due_on`, [day, scope]);
  assert.equal(balances.length, 12);
  const invoiceStates = Object.fromEntries(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE']
    .map(state => [state, balances.filter(row => row.balance === state).length]));
  assert.deepEqual(Object.values(invoiceStates), [3, 3, 3, 3]);
  assert.equal(await count('SELECT COUNT(*) n FROM payment_allocations WHERE invoice_id=?', [id(18, 2)]), 2);
  return { classes: classes.length, crm, attendance, invoiceStates };
}
