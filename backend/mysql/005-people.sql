CREATE TABLE IF NOT EXISTS levels (
  id CHAR(36) PRIMARY KEY,
  program_id CHAR(36) NOT NULL,
  code VARCHAR(48) NOT NULL,
  label VARCHAR(160) NOT NULL,
  state ENUM('active','retired') NOT NULL DEFAULT 'active',
  UNIQUE KEY uq_level_code (program_id, code),
  FOREIGN KEY (program_id) REFERENCES programs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS students (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  birth_date DATE NULL,
  level_id CHAR(36) NULL,
  owner_id CHAR(36) NULL,
  state ENUM('active','archived') NOT NULL DEFAULT 'active',
  FOREIGN KEY (level_id) REFERENCES levels(id),
  FOREIGN KEY (owner_id) REFERENCES users(id),
  KEY ix_student_owner (owner_id, state, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS guardians (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NULL,
  phone VARCHAR(32) NULL,
  owner_id CHAR(36) NULL,
  state ENUM('active','archived') NOT NULL DEFAULT 'active',
  FOREIGN KEY (owner_id) REFERENCES users(id),
  KEY ix_guardian_owner (owner_id, state, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS student_guardians (
  id CHAR(36) PRIMARY KEY,
  student_id CHAR(36) NOT NULL,
  guardian_id CHAR(36) NOT NULL,
  relationship VARCHAR(48) NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  linked_at DATETIME(3) NOT NULL,
  verified_at DATETIME(3) NULL,
  verified_by CHAR(36) NULL,
  ended_at DATETIME(3) NULL,
  end_reason VARCHAR(240) NULL,
  active_guardian_id CHAR(36) GENERATED ALWAYS AS (IF(ended_at IS NULL, guardian_id, NULL)) STORED,
  primary_student_id CHAR(36) GENERATED ALWAYS AS (IF(ended_at IS NULL AND is_primary, student_id, NULL)) STORED,
  UNIQUE KEY uq_guardian_pair (student_id, active_guardian_id),
  UNIQUE KEY uq_student_primary (primary_student_id),
  KEY ix_guardian_relationships (guardian_id, ended_at, student_id),
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (guardian_id) REFERENCES guardians(id),
  FOREIGN KEY (verified_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS student_guardian_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  link_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  action VARCHAR(32) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  FOREIGN KEY (link_id) REFERENCES student_guardians(id),
  FOREIGN KEY (actor_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS teachers (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL UNIQUE,
  display_name VARCHAR(160) NOT NULL,
  state ENUM('active','archived') NOT NULL DEFAULT 'active',
  skills JSON NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO teachers (id, user_id, display_name)
SELECT u.id, u.id, u.display_name FROM users u
WHERE u.role_id = 'teacher' AND NOT EXISTS (SELECT 1 FROM teachers t WHERE t.user_id = u.id OR t.id = u.id);

CREATE TABLE IF NOT EXISTS teacher_availability (
  id CHAR(36) PRIMARY KEY,
  teacher_id CHAR(36) NOT NULL,
  timezone VARCHAR(64) NOT NULL,
  weekday TINYINT UNSIGNED NOT NULL,
  start_minute SMALLINT UNSIGNED NOT NULL,
  end_minute SMALLINT UNSIGNED NOT NULL,
  valid_from DATE NOT NULL,
  valid_to DATE NULL,
  superseded_at DATETIME(3) NULL,
  KEY ix_teacher_availability (teacher_id, valid_from, weekday),
  CHECK (weekday BETWEEN 1 AND 7 AND start_minute < end_minute AND end_minute <= 1440),
  CHECK (valid_to IS NULL OR valid_to > valid_from),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lead_people (
  lead_id CHAR(36) PRIMARY KEY,
  student_id CHAR(36) NOT NULL,
  guardian_id CHAR(36) NOT NULL,
  link_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  fingerprint BINARY(32) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY ix_people_student (student_id),
  KEY ix_people_guardian (guardian_id),
  FOREIGN KEY (lead_id) REFERENCES leads(id),
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (guardian_id) REFERENCES guardians(id),
  FOREIGN KEY (link_id) REFERENCES student_guardians(id),
  FOREIGN KEY (actor_id) REFERENCES users(id)
) ENGINE=InnoDB;
