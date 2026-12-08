import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import options from '../src/mysql-options.cjs';
import { localDatabaseUrl } from './local-db.mjs';
import { AcademicService } from '../dist/academic.js';
import { PeopleService } from '../dist/people.js';
import { localDay } from '../dist/academic-time.js';

const academic = new AcademicService();
const people = new PeopleService();
const id = (group, number) => '6d15e5ed-432e-4e05-9f23-' + String(group * 100 + number).padStart(12, '0');
const created = { classes: 0, students: 0, guardians: 0, links: 0, enrollments: 0, memberships: 0, assignments: 0 };

async function seed(db, schema) {
  const rows = async (sql, args = []) => (await db.execute(sql, args))[0];
  const one = async (sql, args) => (await rows(sql, args))[0];
  const insert = async (table, data) => {
    const columns = Object.keys(data);
    await db.execute('INSERT INTO ' + table + ' (' + columns.join(',') + ') VALUES (' +
      columns.map(() => '?').join(',') + ')', Object.values(data));
    created[table]++;
  };

  assert.equal((await one('SELECT DATABASE() AS db')).db, schema);
  await db.beginTransaction();
  try {
    assert.ok(await one('SELECT id FROM academic_lock WHERE id=1 FOR UPDATE'), 'Academic migration required');
    const program = await one("SELECT id FROM programs WHERE code='demo-trial' AND state='active' FOR SHARE");
    const level = program && await one("SELECT id FROM levels WHERE program_id=? AND code='demo-level' AND state='active' FOR SHARE", [program.id]);
    const teacher = await one("SELECT t.id FROM teachers t JOIN users u ON u.id=t.user_id WHERE u.email='teacher@example.test' AND u.role_id='teacher' AND u.status='active' AND t.state='active' FOR SHARE");
    const actor = await one("SELECT id, role_id AS role FROM users WHERE email='ceo@example.test' AND role_id='ceo' AND status='active' FOR SHARE");
    assert.ok(program && level && teacher && actor, 'Active demo program, level, teacher and manager required');
    const day = localDay();
    const results = [];

    for (let group = 1; group <= 2; group++) {
      const classId = id(1, group);
      const name = 'Lớp Demo 0' + group;
      const cls = await one('SELECT * FROM classes WHERE id=? FOR UPDATE', [classId]);
      if (!cls) {
        await insert('classes', { id: classId, program_id: program.id, level_id: level.id, name, kind: 'GROUP', capacity: 5 });
      } else {
        assert.ok(cls.program_id === program.id && cls.level_id === level.id && cls.state === 'active' &&
          cls.kind === 'GROUP' && cls.capacity >= 5, 'Existing demo class conflicts with fixture');
      }
      const assignmentArgs = [classId, day, day];
      const assignments = await rows('SELECT teacher_id FROM teacher_assignments WHERE class_id=? AND from_on<=? AND (to_on IS NULL OR to_on>?)', assignmentArgs);
      if (!assignments.length) {
        assert.ok(!await one('SELECT id FROM teacher_assignments WHERE class_id=? AND (to_on IS NULL OR to_on>?)', [classId, day]), 'Existing teacher assignment conflicts with fixture');
        await academic.assignTeacher(db, actor, classId, { teacher_id: teacher.id, starts: day });
        created.assignments++;
      } else {
        assert.ok(assignments.length === 1 && assignments[0].teacher_id === teacher.id, 'Existing teacher assignment conflicts with fixture');
      }

      const expectedRoster = [];
      for (let seat = 1; seat <= 5; seat++) {
        const number = (group - 1) * 5 + seat;
        const label = String(number).padStart(2, '0');
        const student = id(2, number);
        const guardian = id(3, number);
        const email = 'hoper-demo-parent-' + label + '@example.test';
        expectedRoster.push(student);
        const studentRow = await one('SELECT state FROM students WHERE id=? FOR UPDATE', [student]);
        const guardianRow = await one('SELECT state,email FROM guardians WHERE id=? FOR UPDATE', [guardian]);
        if (!studentRow) await insert('students', { id: student, name: 'Học viên Demo ' + label, level_id: level.id });
        else assert.equal(studentRow.state, 'active');
        if (!guardianRow) await insert('guardians', { id: guardian, name: 'Phụ huynh Demo ' + label, email });
        else assert.ok(guardianRow.state === 'active' && guardianRow.email === email, 'Existing guardian conflicts with fixture');

        const links = await rows('SELECT guardian_id,is_primary,ended_at FROM student_guardians WHERE student_id=? AND (guardian_id=? OR (is_primary AND ended_at IS NULL)) FOR UPDATE', [student, guardian]);
        if (!links.length) {
          await people.createLink(db, student, guardian, actor, 'parent', true);
          created.links++;
        } else {
          assert.ok(links.length === 1 && links[0].guardian_id === guardian && links[0].is_primary && !links[0].ended_at, 'Existing guardian link conflicts with fixture');
        }

        const enrollments = await rows('SELECT id FROM enrollments WHERE student_id=? AND program_id=?', [student, program.id]);
        if (!enrollments.length) {
          await academic.enroll(db, actor, student, classId, day, undefined, program.id);
          created.enrollments++;
          created.memberships++;
        } else {
          assert.equal(enrollments.length, 1, 'Existing enrollments conflict with fixture');
          const enrollmentId = enrollments[0].id;
          const memberships = await rows('SELECT id FROM memberships WHERE enrollment_id=?', [enrollmentId]);
          if (!memberships.length) {
            const enrollment = await academic.enrollmentRow(db, actor, enrollmentId);
            await academic.placement(db, actor, enrollment, classId, day);
            created.memberships++;
          }
        }
      }

      const roster = await rows(`SELECT e.student_id FROM memberships m JOIN enrollments e ON e.id=m.enrollment_id
        WHERE m.class_id=? AND m.from_on<=? AND (m.to_on IS NULL OR m.to_on>?)
        AND e.state='active' AND e.start_on<=? AND (e.end_on IS NULL OR e.end_on>?) ORDER BY e.student_id`,
      [classId, day, day, day, day]);
      assert.deepEqual(roster.map(row => row.student_id), expectedRoster, 'Demo roster conflicts with fixture');
      const active = await rows('SELECT teacher_id FROM teacher_assignments WHERE class_id=? AND from_on<=? AND (to_on IS NULL OR to_on>?)', assignmentArgs);
      assert.deepEqual(active.map(row => row.teacher_id), [teacher.id]);
      results.push({ class: name, students: roster.length, teacher: 'teacher@example.test' });
    }
    await db.commit();
    console.log(JSON.stringify({ schema, created, classes: results }, null, 2));
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

try {
  const url = localDatabaseUrl();
  const db = await mysql.createConnection(options.mysqlOptions(url));
  try {
    await seed(db, new URL(url).pathname.slice(1));
  } finally {
    await db.end();
  }
} catch (error) {
  // Driver errors can include connection configuration or SQL arguments.
  const reason = error instanceof assert.AssertionError ? error.message
    : error.getResponse?.()?.code ?? error.code ?? 'Check local database configuration and demo prerequisites';
  console.error('Demo seed failed:', reason);
  process.exitCode = 1;
}
