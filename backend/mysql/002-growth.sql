CREATE TABLE IF NOT EXISTS rubric_versions (
  id VARCHAR(120) PRIMARY KEY,
  program VARCHAR(120) NOT NULL,
  version BIGINT NOT NULL,
  title VARCHAR(160) NOT NULL,
  criteria TEXT NOT NULL,
  actor VARCHAR(120) NOT NULL,
  created_at VARCHAR(24) NOT NULL,
  UNIQUE(program,version),
  FOREIGN KEY (actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS assessments (
  id VARCHAR(120) PRIMARY KEY,
  student_id VARCHAR(120) NOT NULL,
  rubric_id VARCHAR(120) NOT NULL,
  criterion BIGINT NOT NULL,
  score BIGINT NOT NULL CHECK(score BETWEEN 1 AND 4),
  assessed_on VARCHAR(120) NOT NULL,
  evidence TEXT NOT NULL,
  actor VARCHAR(120) NOT NULL,
  created_at VARCHAR(24) NOT NULL,
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (rubric_id) REFERENCES rubric_versions(id),
  FOREIGN KEY (actor) REFERENCES users(id),
  KEY assessments_student (student_id,assessed_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS coaching_sessions (
  id VARCHAR(120) PRIMARY KEY,
  student_id VARCHAR(120) NOT NULL,
  teacher_id VARCHAR(120) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  ends VARCHAR(24) NOT NULL,
  state VARCHAR(24) NOT NULL DEFAULT 'scheduled'
    CHECK(state IN ('scheduled','completed','cancelled')),
  note TEXT NOT NULL DEFAULT (''),
  goal TEXT NOT NULL DEFAULT (''),
  version BIGINT NOT NULL DEFAULT 1,
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id),
  KEY coaching_teacher_time (teacher_id,starts,ends),
  KEY coaching_student_time (student_id,starts,ends)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS challenges (
  id VARCHAR(120) PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  event_on VARCHAR(120) NOT NULL,
  state VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','completed','published')),
  version BIGINT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS challenge_participants (
  challenge_id VARCHAR(120) NOT NULL,
  student_id VARCHAR(120) NOT NULL,
  result VARCHAR(24) CHECK(result IN ('completed','absent')),
  note TEXT NOT NULL DEFAULT (''),
  PRIMARY KEY(challenge_id,student_id),
  FOREIGN KEY (challenge_id) REFERENCES challenges(id),
  FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS achievements (
  id VARCHAR(120) PRIMARY KEY,
  student_id VARCHAR(120) NOT NULL,
  challenge_id VARCHAR(120) NOT NULL,
  title VARCHAR(160) NOT NULL,
  milestone TEXT NOT NULL,
  evidence TEXT NOT NULL,
  awarded_on VARCHAR(120) NOT NULL,
  published_at VARCHAR(24),
  UNIQUE(challenge_id,student_id),
  FOREIGN KEY(challenge_id,student_id) REFERENCES challenge_participants(challenge_id,student_id),
  FOREIGN KEY (student_id) REFERENCES students(id),
  KEY achievements_student (student_id,awarded_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS parent_report_versions (
  id VARCHAR(120) PRIMARY KEY,
  student_id VARCHAR(120) NOT NULL,
  period VARCHAR(7) NOT NULL,
  edition BIGINT NOT NULL,
  revision BIGINT NOT NULL DEFAULT 1,
  state VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','submitted','approved','published')),
  summary TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  authored_by VARCHAR(120) NOT NULL,
  approved_by VARCHAR(120),
  approved_at VARCHAR(24),
  published_at VARCHAR(24),
  UNIQUE(student_id,period,edition),
  open_period VARCHAR(7) GENERATED ALWAYS AS (CASE WHEN state<>'published' THEN period END) VIRTUAL INVISIBLE,
  UNIQUE KEY open_parent_report (student_id,open_period),
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (authored_by) REFERENCES users(id),
  FOREIGN KEY (approved_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS parent_accounts (
  guardian_id VARCHAR(120) PRIMARY KEY,
  user_id VARCHAR(120) NOT NULL UNIQUE,
  FOREIGN KEY (guardian_id) REFERENCES guardians(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS parent_access (
  guardian_id VARCHAR(120) NOT NULL,
  student_id VARCHAR(120) NOT NULL,
  verified_by VARCHAR(120) NOT NULL,
  verified_at VARCHAR(24) NOT NULL,
  revoked_at VARCHAR(24),
  PRIMARY KEY(guardian_id,student_id),
  FOREIGN KEY (guardian_id) REFERENCES guardians(id),
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (verified_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
