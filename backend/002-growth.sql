CREATE TABLE users_growth (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','ceo','academic','admissions','teacher','finance','parent')),
  password TEXT, state TEXT NOT NULL CHECK(state IN ('invited','active','locked'))
);
INSERT INTO users_growth SELECT id,email,name,role,password,state FROM users;
DROP TABLE users;
ALTER TABLE users_growth RENAME TO users;

CREATE TABLE rubric_versions (
  id TEXT PRIMARY KEY, program TEXT NOT NULL, version INTEGER NOT NULL,
  title TEXT NOT NULL, criteria TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL,
  UNIQUE(program,version)
);
CREATE TABLE assessments (
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id),
  rubric_id TEXT NOT NULL REFERENCES rubric_versions(id), criterion INTEGER NOT NULL,
  score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 4), assessed_on TEXT NOT NULL,
  evidence TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL
);
CREATE INDEX assessments_student ON assessments(student_id,assessed_on);
CREATE TABLE coaching_sessions (
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id), teacher_id TEXT NOT NULL REFERENCES teachers(id),
  starts TEXT NOT NULL, ends TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'scheduled'
    CHECK(state IN ('scheduled','completed','cancelled')), note TEXT NOT NULL DEFAULT '', goal TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX coaching_teacher_time ON coaching_sessions(teacher_id,starts,ends);
CREATE INDEX coaching_student_time ON coaching_sessions(student_id,starts,ends);

CREATE TABLE challenges (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, event_on TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','completed','published')),
  version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE challenge_participants (
  challenge_id TEXT NOT NULL REFERENCES challenges(id), student_id TEXT NOT NULL REFERENCES students(id),
  result TEXT CHECK(result IN ('completed','absent')), note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(challenge_id,student_id)
);
CREATE TABLE achievements (
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id), challenge_id TEXT NOT NULL,
  title TEXT NOT NULL, milestone TEXT NOT NULL, evidence TEXT NOT NULL, awarded_on TEXT NOT NULL,
  published_at TEXT, UNIQUE(challenge_id,student_id),
  FOREIGN KEY(challenge_id,student_id) REFERENCES challenge_participants(challenge_id,student_id)
);
CREATE INDEX achievements_student ON achievements(student_id,awarded_on);

CREATE TABLE parent_report_versions (
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id),
  period TEXT NOT NULL, edition INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
  state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','submitted','approved','published')),
  summary TEXT NOT NULL, snapshot TEXT NOT NULL, authored_by TEXT NOT NULL REFERENCES users(id),
  approved_by TEXT REFERENCES users(id), approved_at TEXT, published_at TEXT,
  UNIQUE(student_id,period,edition)
);
CREATE UNIQUE INDEX open_parent_report ON parent_report_versions(student_id,period) WHERE state<>'published';

CREATE TABLE parent_accounts (
  guardian_id TEXT PRIMARY KEY REFERENCES guardians(id), user_id TEXT NOT NULL UNIQUE REFERENCES users(id)
);
CREATE TABLE parent_access (
  guardian_id TEXT NOT NULL REFERENCES guardians(id), student_id TEXT NOT NULL REFERENCES students(id),
  verified_by TEXT NOT NULL REFERENCES users(id), verified_at TEXT NOT NULL, revoked_at TEXT,
  PRIMARY KEY(guardian_id,student_id)
);
