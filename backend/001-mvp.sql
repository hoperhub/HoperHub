CREATE TABLE users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','ceo','academic','admissions','teacher','finance')),
  password TEXT, state TEXT NOT NULL CHECK(state IN ('invited','active','locked'))
);
CREATE TABLE login_sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE TABLE invites (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE TABLE audit (
  id INTEGER PRIMARY KEY, actor TEXT REFERENCES users(id), action TEXT NOT NULL,
  target TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE leads (
  id TEXT PRIMARY KEY, contact TEXT NOT NULL, channel TEXT NOT NULL,
  learner TEXT NOT NULL, program TEXT NOT NULL, availability TEXT NOT NULL,
  source TEXT NOT NULL, created TEXT NOT NULL, assigned TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'new', fingerprint TEXT NOT NULL
);
CREATE INDEX lead_fingerprint ON leads(fingerprint, created);
CREATE TABLE requests (
  scope TEXT NOT NULL, key TEXT NOT NULL, fingerprint TEXT NOT NULL, target TEXT NOT NULL,
  PRIMARY KEY (scope,key)
);
CREATE TABLE activities (
  id TEXT PRIMARY KEY, lead_id TEXT NOT NULL REFERENCES leads(id), actor TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL, note TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE teachers (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES users(id), name TEXT NOT NULL
);
CREATE TABLE trials (
  id TEXT PRIMARY KEY, lead_id TEXT NOT NULL REFERENCES leads(id), teacher_id TEXT NOT NULL REFERENCES teachers(id),
  starts TEXT NOT NULL, ends TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'scheduled', outcome TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX active_trial ON trials(lead_id) WHERE status='scheduled';
CREATE TABLE students (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE guardians (id TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL);
CREATE TABLE student_guardians (
  student_id TEXT NOT NULL REFERENCES students(id), guardian_id TEXT NOT NULL REFERENCES guardians(id),
  PRIMARY KEY (student_id, guardian_id)
);
CREATE TABLE enrollments (
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id), lead_id TEXT NOT NULL UNIQUE REFERENCES leads(id),
  program TEXT NOT NULL, enrolled_on TEXT NOT NULL
);
CREATE TABLE classes (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, program TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity > 0)
);
CREATE TABLE assignments (
  id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id), teacher_id TEXT NOT NULL REFERENCES teachers(id),
  starts TEXT NOT NULL, ends TEXT, UNIQUE(class_id,starts), CHECK(ends IS NULL OR starts < ends)
);
CREATE TABLE memberships (
  id TEXT PRIMARY KEY, enrollment_id TEXT NOT NULL REFERENCES enrollments(id), class_id TEXT NOT NULL REFERENCES classes(id),
  starts TEXT NOT NULL, ends TEXT, CHECK(ends IS NULL OR starts < ends)
);
CREATE UNIQUE INDEX active_membership ON memberships(enrollment_id) WHERE ends IS NULL;
CREATE TABLE recurring_schedules (
  id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id), starts TEXT NOT NULL, ends TEXT NOT NULL,
  weeks INTEGER NOT NULL, UNIQUE(class_id,starts,ends,weeks)
);
CREATE TABLE class_sessions (
  id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id), recurring_id TEXT REFERENCES recurring_schedules(id),
  original_start TEXT NOT NULL, starts TEXT NOT NULL, ends TEXT NOT NULL,
  substitute TEXT REFERENCES teachers(id), makeup_for TEXT UNIQUE REFERENCES class_sessions(id),
  status TEXT NOT NULL DEFAULT 'scheduled', lesson_log TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX class_session_time ON class_sessions(starts, ends);
CREATE TABLE attendance (
  session_id TEXT NOT NULL REFERENCES class_sessions(id), student_id TEXT NOT NULL REFERENCES students(id),
  status TEXT NOT NULL, PRIMARY KEY(session_id,student_id)
);
CREATE TABLE invoices (
  id TEXT PRIMARY KEY, enrollment_id TEXT NOT NULL REFERENCES enrollments(id), period TEXT NOT NULL,
  due_on TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount > 0), issued_on TEXT,
  UNIQUE(enrollment_id,period)
);
CREATE TABLE payments (
  id TEXT PRIMARY KEY, invoice_id TEXT NOT NULL REFERENCES invoices(id), amount INTEGER NOT NULL CHECK(amount > 0),
  received_on TEXT NOT NULL, method TEXT NOT NULL, reference TEXT UNIQUE, reconciled_at TEXT,
  reconciled_by TEXT REFERENCES users(id)
);
CREATE TABLE session_changes (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES class_sessions(id), actor TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL, previous_start TEXT NOT NULL, previous_end TEXT NOT NULL,
  new_start TEXT NOT NULL, new_end TEXT NOT NULL, reason TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE lesson_revisions (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES class_sessions(id), actor TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL, previous TEXT NOT NULL, at TEXT NOT NULL
);
