CREATE TABLE IF NOT EXISTS app_write_lock (id INT PRIMARY KEY) ENGINE=InnoDB;

-- statement
INSERT INTO app_write_lock VALUES (1) ON DUPLICATE KEY UPDATE id=1;

-- statement
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(120) PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  role VARCHAR(24) NOT NULL CHECK(role IN ('admin','ceo','academic','admissions','teacher','finance','parent')),
  password VARCHAR(255),
  state VARCHAR(24) NOT NULL CHECK(state IN ('invited','active','locked'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS login_sessions (
  token VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(120) NOT NULL,
  expires BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS invites (
  token VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(120) NOT NULL UNIQUE,
  expires BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS audit (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor VARCHAR(120),
  action VARCHAR(40) NOT NULL,
  target TEXT NOT NULL,
  at VARCHAR(24) NOT NULL,
  FOREIGN KEY (actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS leads (
  id VARCHAR(120) PRIMARY KEY,
  contact VARCHAR(254) NOT NULL,
  channel VARCHAR(254) NOT NULL,
  learner VARCHAR(120) NOT NULL,
  program VARCHAR(120) NOT NULL,
  availability TEXT NOT NULL,
  source VARCHAR(120) NOT NULL,
  created VARCHAR(24) NOT NULL,
  assigned VARCHAR(120),
  status VARCHAR(24) NOT NULL DEFAULT 'new',
  fingerprint VARCHAR(64) NOT NULL,
  FOREIGN KEY (assigned) REFERENCES users(id),
  KEY lead_fingerprint (fingerprint, created)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS requests (
  scope VARCHAR(160) NOT NULL,
  request_key VARCHAR(120) NOT NULL,
  fingerprint VARCHAR(64) NOT NULL,
  target TEXT NOT NULL,
  PRIMARY KEY (scope,request_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS activities (
  id VARCHAR(120) PRIMARY KEY,
  lead_id VARCHAR(120) NOT NULL,
  actor VARCHAR(120) NOT NULL,
  kind VARCHAR(48) NOT NULL,
  note TEXT NOT NULL,
  at VARCHAR(24) NOT NULL,
  ordinal BIGINT NOT NULL AUTO_INCREMENT INVISIBLE UNIQUE,
  FOREIGN KEY (lead_id) REFERENCES leads(id),
  FOREIGN KEY (actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS teachers (
  id VARCHAR(120) PRIMARY KEY,
  user_id VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS trials (
  id VARCHAR(120) PRIMARY KEY,
  lead_id VARCHAR(120) NOT NULL,
  teacher_id VARCHAR(120) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  ends VARCHAR(24) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'scheduled',
  outcome TEXT NOT NULL DEFAULT (''),
  version BIGINT NOT NULL DEFAULT 1,
  active_lead VARCHAR(120) GENERATED ALWAYS AS (CASE WHEN status='scheduled' THEN lead_id END) VIRTUAL INVISIBLE,
  UNIQUE KEY active_trial (active_lead),
  FOREIGN KEY (lead_id) REFERENCES leads(id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS students (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(160) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS guardians (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  contact VARCHAR(254) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS student_guardians (
  student_id VARCHAR(120) NOT NULL,
  guardian_id VARCHAR(120) NOT NULL,
  PRIMARY KEY (student_id, guardian_id),
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (guardian_id) REFERENCES guardians(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS enrollments (
  id VARCHAR(120) PRIMARY KEY,
  student_id VARCHAR(120) NOT NULL,
  lead_id VARCHAR(120) NOT NULL UNIQUE,
  program VARCHAR(120) NOT NULL,
  enrolled_on VARCHAR(120) NOT NULL,
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (lead_id) REFERENCES leads(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS classes (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  program VARCHAR(120) NOT NULL,
  capacity BIGINT NOT NULL CHECK(capacity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS assignments (
  id VARCHAR(120) PRIMARY KEY,
  class_id VARCHAR(120) NOT NULL,
  teacher_id VARCHAR(120) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  ends VARCHAR(24),
  UNIQUE(class_id,starts),
  CHECK(ends IS NULL OR starts < ends),
  FOREIGN KEY (class_id) REFERENCES classes(id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS memberships (
  id VARCHAR(120) PRIMARY KEY,
  enrollment_id VARCHAR(120) NOT NULL,
  class_id VARCHAR(120) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  ends VARCHAR(24),
  CHECK(ends IS NULL OR starts < ends),
  active_enrollment VARCHAR(120) GENERATED ALWAYS AS (CASE WHEN ends IS NULL THEN enrollment_id END) VIRTUAL INVISIBLE,
  UNIQUE KEY active_membership (active_enrollment),
  FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY (class_id) REFERENCES classes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS recurring_schedules (
  id VARCHAR(120) PRIMARY KEY,
  class_id VARCHAR(120) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  ends VARCHAR(24) NOT NULL,
  weeks BIGINT NOT NULL,
  UNIQUE(class_id,starts,ends,weeks),
  FOREIGN KEY (class_id) REFERENCES classes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS class_sessions (
  id VARCHAR(120) PRIMARY KEY,
  class_id VARCHAR(120) NOT NULL,
  recurring_id VARCHAR(120),
  original_start VARCHAR(24) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  ends VARCHAR(24) NOT NULL,
  substitute VARCHAR(120),
  makeup_for VARCHAR(120) UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'scheduled',
  lesson_log TEXT NOT NULL DEFAULT (''),
  version BIGINT NOT NULL DEFAULT 1,
  FOREIGN KEY (class_id) REFERENCES classes(id),
  FOREIGN KEY (recurring_id) REFERENCES recurring_schedules(id),
  FOREIGN KEY (substitute) REFERENCES teachers(id),
  FOREIGN KEY (makeup_for) REFERENCES class_sessions(id),
  KEY class_session_time (starts, ends)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS attendance (
  session_id VARCHAR(120) NOT NULL,
  student_id VARCHAR(120) NOT NULL,
  status VARCHAR(24) NOT NULL,
  PRIMARY KEY(session_id,student_id),
  FOREIGN KEY (session_id) REFERENCES class_sessions(id),
  FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS invoices (
  id VARCHAR(120) PRIMARY KEY,
  enrollment_id VARCHAR(120) NOT NULL,
  period VARCHAR(7) NOT NULL,
  due_on VARCHAR(120) NOT NULL,
  amount BIGINT NOT NULL CHECK(amount > 0),
  issued_on VARCHAR(120),
  UNIQUE(enrollment_id,period),
  FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(120) PRIMARY KEY,
  invoice_id VARCHAR(120) NOT NULL,
  amount BIGINT NOT NULL CHECK(amount > 0),
  received_on VARCHAR(120) NOT NULL,
  method VARCHAR(24) NOT NULL,
  reference VARCHAR(120) COLLATE utf8mb4_0900_as_ci UNIQUE,
  reconciled_at VARCHAR(24),
  reconciled_by VARCHAR(120),
  ordinal BIGINT NOT NULL AUTO_INCREMENT INVISIBLE UNIQUE,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  FOREIGN KEY (reconciled_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS session_changes (
  id VARCHAR(120) PRIMARY KEY,
  session_id VARCHAR(120) NOT NULL,
  actor VARCHAR(120) NOT NULL,
  action VARCHAR(40) NOT NULL,
  previous_start VARCHAR(24) NOT NULL,
  previous_end VARCHAR(24) NOT NULL,
  new_start VARCHAR(24) NOT NULL,
  new_end VARCHAR(24) NOT NULL,
  reason TEXT NOT NULL,
  at VARCHAR(24) NOT NULL,
  ordinal BIGINT NOT NULL AUTO_INCREMENT INVISIBLE UNIQUE,
  FOREIGN KEY (session_id) REFERENCES class_sessions(id),
  FOREIGN KEY (actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS lesson_revisions (
  id VARCHAR(120) PRIMARY KEY,
  session_id VARCHAR(120) NOT NULL,
  actor VARCHAR(120) NOT NULL,
  kind VARCHAR(48) NOT NULL,
  previous TEXT NOT NULL,
  at VARCHAR(24) NOT NULL,
  FOREIGN KEY (session_id) REFERENCES class_sessions(id),
  FOREIGN KEY (actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
