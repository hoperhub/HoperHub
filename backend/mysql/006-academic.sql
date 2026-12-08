CREATE TABLE IF NOT EXISTS academic_lock (
  id TINYINT PRIMARY KEY
) ENGINE=InnoDB;
INSERT IGNORE INTO academic_lock VALUES (1);

CREATE TABLE IF NOT EXISTS classes (
  id CHAR(36) PRIMARY KEY,
  program_id CHAR(36) NOT NULL,
  level_id CHAR(36) NULL,
  name VARCHAR(160) NOT NULL,
  kind ENUM('GROUP','ONE_TO_ONE') NOT NULL,
  capacity SMALLINT UNSIGNED NOT NULL,
  state ENUM('active','archived') NOT NULL DEFAULT 'active',
  CHECK (capacity > 0 AND (kind <> 'ONE_TO_ONE' OR capacity = 1)),
  FOREIGN KEY (program_id) REFERENCES programs(id),
  FOREIGN KEY (level_id) REFERENCES levels(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS enrollments (
  id CHAR(36) PRIMARY KEY,
  student_id CHAR(36) NOT NULL,
  program_id CHAR(36) NOT NULL,
  lead_id CHAR(36) NULL UNIQUE,
  start_on DATE NOT NULL,
  end_on DATE NULL,
  state ENUM('active','completed','withdrawn') NOT NULL DEFAULT 'active',
  INDEX (student_id, program_id, start_on),
  CHECK (end_on IS NULL OR end_on > start_on),
  FOREIGN KEY (student_id) REFERENCES students(id),
  FOREIGN KEY (program_id) REFERENCES programs(id),
  FOREIGN KEY (lead_id) REFERENCES leads(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS memberships (
  id CHAR(36) PRIMARY KEY,
  enrollment_id CHAR(36) NOT NULL,
  class_id CHAR(36) NOT NULL,
  from_on DATE NOT NULL,
  to_on DATE NULL,
  UNIQUE KEY (enrollment_id, from_on),
  INDEX (class_id, from_on, to_on),
  CHECK (to_on IS NULL OR to_on > from_on),
  FOREIGN KEY (enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY (class_id) REFERENCES classes(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS teacher_assignments (
  id CHAR(36) PRIMARY KEY,
  class_id CHAR(36) NOT NULL,
  teacher_id CHAR(36) NOT NULL,
  from_on DATE NOT NULL,
  to_on DATE NULL,
  UNIQUE KEY (class_id, from_on),
  INDEX (teacher_id, from_on, to_on),
  CHECK (to_on IS NULL OR to_on > from_on),
  FOREIGN KEY (class_id) REFERENCES classes(id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS class_schedules (
  id CHAR(36) PRIMARY KEY,
  class_id CHAR(36) NOT NULL,
  starts_on DATE NOT NULL,
  through_on DATE NOT NULL,
  timezone VARCHAR(64) NOT NULL,
  rules JSON NOT NULL,
  FOREIGN KEY (class_id) REFERENCES classes(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS class_sessions (
  id CHAR(36) PRIMARY KEY,
  class_id CHAR(36) NOT NULL,
  schedule_id CHAR(36) NULL,
  makeup_for CHAR(36) NULL UNIQUE,
  teacher_id CHAR(36) NOT NULL,
  teacher_user_id CHAR(36) NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  state ENUM('scheduled','cancelled','completed') NOT NULL DEFAULT 'scheduled',
  version INT UNSIGNED NOT NULL DEFAULT 1,
  INDEX (class_id, starts_at),
  INDEX (teacher_id, starts_at),
  INDEX (teacher_user_id, starts_at),
  CHECK (starts_at < ends_at),
  FOREIGN KEY (class_id) REFERENCES classes(id),
  FOREIGN KEY (schedule_id) REFERENCES class_schedules(id),
  FOREIGN KEY (makeup_for) REFERENCES class_sessions(id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id),
  FOREIGN KEY (teacher_user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attendance (
  session_id CHAR(36) NOT NULL,
  student_id CHAR(36) NOT NULL,
  status ENUM('PRESENT','ABSENT','LATE','EXCUSED') NOT NULL,
  PRIMARY KEY (session_id, student_id),
  FOREIGN KEY (session_id) REFERENCES class_sessions(id),
  FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lesson_notes (
  session_id CHAR(36) PRIMARY KEY,
  body TEXT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES class_sessions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS academic_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  target_type VARCHAR(24) NOT NULL,
  target_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  action VARCHAR(32) NOT NULL,
  details JSON NOT NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX (target_type, target_id, id),
  FOREIGN KEY (actor_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS academic_requests (
  actor_id CHAR(36) NOT NULL,
  action VARCHAR(120) NOT NULL,
  request_hash BINARY(32) NOT NULL,
  fingerprint BINARY(32) NOT NULL,
  result JSON NOT NULL,
  PRIMARY KEY (actor_id, action, request_hash),
  FOREIGN KEY (actor_id) REFERENCES users(id)
) ENGINE=InnoDB;
