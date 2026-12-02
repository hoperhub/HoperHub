CREATE TABLE IF NOT EXISTS scale_documents (
  id VARCHAR(120) PRIMARY KEY,
  owner VARCHAR(120) NOT NULL,
  filename VARCHAR(150) NOT NULL,
  media_type VARCHAR(32) NOT NULL,
  contents MEDIUMBLOB NOT NULL,
  checksum VARCHAR(64) NOT NULL,
  UNIQUE(owner,checksum),
  FOREIGN KEY (owner) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS expenses (
  id VARCHAR(120) PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(64) NOT NULL,
  incurred_on VARCHAR(120) NOT NULL,
  amount BIGINT NOT NULL CHECK(amount>0),
  document_id VARCHAR(120) NOT NULL,
  owner VARCHAR(120) NOT NULL,
  approver VARCHAR(120),
  state VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','submitted','approved','returned')),
  version BIGINT NOT NULL DEFAULT 1,
  FOREIGN KEY (document_id) REFERENCES scale_documents(id),
  FOREIGN KEY (owner) REFERENCES users(id),
  FOREIGN KEY (approver) REFERENCES users(id),
  KEY expenses_by_date (incurred_on,state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS teacher_rates (
  id VARCHAR(120) PRIMARY KEY,
  teacher_id VARCHAR(120) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  basis VARCHAR(24) NOT NULL CHECK(basis IN ('session','hour')),
  amount BIGINT NOT NULL CHECK(amount>0),
  actor VARCHAR(120) NOT NULL,
  created_at VARCHAR(24) NOT NULL,
  UNIQUE(teacher_id,starts),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id),
  FOREIGN KEY (actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS payroll_periods (
  id VARCHAR(120) PRIMARY KEY,
  period VARCHAR(7) NOT NULL UNIQUE,
  owner VARCHAR(120) NOT NULL,
  approver VARCHAR(120),
  state VARCHAR(24) NOT NULL DEFAULT 'draft'
    CHECK(state IN ('draft','submitted','approved','returned')),
  version BIGINT NOT NULL DEFAULT 1,
  FOREIGN KEY (owner) REFERENCES users(id),
  FOREIGN KEY (approver) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS payroll_lines (
  period_id VARCHAR(120) NOT NULL,
  session_id VARCHAR(120) NOT NULL,
  teacher_id VARCHAR(120) NOT NULL,
  teacher_name VARCHAR(160) NOT NULL,
  class_name VARCHAR(160) NOT NULL,
  starts VARCHAR(24) NOT NULL,
  ends VARCHAR(24) NOT NULL,
  kind VARCHAR(48) NOT NULL,
  rate_id VARCHAR(120) NOT NULL,
  basis VARCHAR(24) NOT NULL,
  rate_amount BIGINT NOT NULL,
  amount BIGINT NOT NULL CHECK(amount>=0),
  PRIMARY KEY(period_id,session_id),
  FOREIGN KEY (period_id) REFERENCES payroll_periods(id),
  FOREIGN KEY (session_id) REFERENCES class_sessions(id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id),
  FOREIGN KEY (rate_id) REFERENCES teacher_rates(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS payroll_adjustments (
  id VARCHAR(120) PRIMARY KEY,
  period_id VARCHAR(120) NOT NULL,
  session_id VARCHAR(120) NOT NULL,
  delta BIGINT NOT NULL CHECK(delta<>0),
  reason TEXT NOT NULL,
  actor VARCHAR(120) NOT NULL,
  created_at VARCHAR(24) NOT NULL,
  voided_at VARCHAR(24),
  voided_by VARCHAR(120),
  void_reason TEXT,
  FOREIGN KEY (period_id) REFERENCES payroll_periods(id),
  FOREIGN KEY (session_id) REFERENCES class_sessions(id),
  FOREIGN KEY (actor) REFERENCES users(id),
  FOREIGN KEY (voided_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS approval_decisions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  expense_id VARCHAR(120),
  payroll_id VARCHAR(120),
  action VARCHAR(40) NOT NULL CHECK(action IN ('submit','approve','return')),
  actor VARCHAR(120) NOT NULL,
  approver VARCHAR(120) NOT NULL,
  reason TEXT NOT NULL,
  at VARCHAR(24) NOT NULL,
  version BIGINT NOT NULL,
  CHECK((expense_id IS NULL)<>(payroll_id IS NULL)),
  FOREIGN KEY (expense_id) REFERENCES expenses(id),
  FOREIGN KEY (payroll_id) REFERENCES payroll_periods(id),
  FOREIGN KEY (actor) REFERENCES users(id),
  FOREIGN KEY (approver) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS notification_policies (
  event_type VARCHAR(32) PRIMARY KEY,
  enabled BIGINT NOT NULL DEFAULT 0,
  audience VARCHAR(32) NOT NULL,
  channel VARCHAR(254) NOT NULL DEFAULT 'inbox' CHECK(channel IN ('inbox','sandbox')),
  hours BIGINT NOT NULL CHECK(hours BETWEEN 0 AND 168)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS notification_jobs (
  id VARCHAR(120) PRIMARY KEY,
  event_type VARCHAR(32) NOT NULL,
  event_key VARCHAR(320) NOT NULL,
  recipient VARCHAR(120) NOT NULL,
  student_id VARCHAR(120),
  channel VARCHAR(254) NOT NULL,
  due_at VARCHAR(24) NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  state VARCHAR(24) NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sent','failed','cancelled')),
  attempts BIGINT NOT NULL DEFAULT 0,
  last_error TEXT,
  updated_at VARCHAR(24) NOT NULL,
  read_at VARCHAR(24),
  UNIQUE(event_type,event_key,recipient),
  FOREIGN KEY (event_type) REFERENCES notification_policies(event_type),
  FOREIGN KEY (recipient) REFERENCES users(id),
  FOREIGN KEY (student_id) REFERENCES students(id),
  KEY notifications_due (state,due_at),
  KEY notifications_recipient (recipient,channel,state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS notification_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  job_id VARCHAR(120) NOT NULL,
  outcome VARCHAR(64) NOT NULL,
  reason TEXT,
  at VARCHAR(24) NOT NULL,
  FOREIGN KEY (job_id) REFERENCES notification_jobs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS integration_settings (
  provider VARCHAR(40) PRIMARY KEY,
  available BIGINT NOT NULL CHECK(available IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS integration_events (
  id VARCHAR(120) PRIMARY KEY,
  provider VARCHAR(40) NOT NULL,
  kind VARCHAR(48) NOT NULL,
  source_id VARCHAR(120) NOT NULL,
  fingerprint VARCHAR(64) NOT NULL,
  payload TEXT NOT NULL,
  state VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK(state IN ('pending','synced','failed','superseded')),
  attempts BIGINT NOT NULL DEFAULT 0,
  last_error TEXT,
  actor VARCHAR(120) NOT NULL,
  updated_at VARCHAR(24) NOT NULL,
  UNIQUE(provider,kind,source_id,fingerprint),
  FOREIGN KEY (actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS integration_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(120) NOT NULL,
  outcome VARCHAR(64) NOT NULL,
  reason TEXT,
  provider_event_id VARCHAR(160),
  at VARCHAR(24) NOT NULL,
  FOREIGN KEY (event_id) REFERENCES integration_events(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
CREATE TABLE IF NOT EXISTS sandbox_calendar (
  source_id VARCHAR(120) PRIMARY KEY,
  event_id VARCHAR(120) NOT NULL,
  provider_event_id VARCHAR(160) NOT NULL UNIQUE,
  payload TEXT NOT NULL,
  confirmed_at VARCHAR(24) NOT NULL,
  FOREIGN KEY (source_id) REFERENCES class_sessions(id),
  FOREIGN KEY (event_id) REFERENCES integration_events(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

-- statement
INSERT INTO notification_policies(event_type,audience,hours) VALUES
  ('trial','teacher',24),('lesson','teacher',24),('attendance','teacher',2),('tuition','parent',48),('report','parent',0)
  ON DUPLICATE KEY UPDATE enabled=enabled;

-- statement
INSERT INTO integration_settings VALUES ('sandbox',1) ON DUPLICATE KEY UPDATE available=available;

-- statement
CREATE TRIGGER IF NOT EXISTS revoke_parent_on_relation_removal AFTER DELETE ON student_guardians
FOR EACH ROW
  UPDATE parent_access SET revoked_at=CONCAT(LEFT(DATE_FORMAT(UTC_TIMESTAMP(3),'%Y-%m-%dT%H:%i:%s.%f'),23),'Z')
  WHERE student_id=OLD.student_id AND guardian_id=OLD.guardian_id AND revoked_at IS NULL;

-- statement
CREATE TRIGGER IF NOT EXISTS revoke_parent_on_relation_change AFTER UPDATE ON student_guardians
FOR EACH ROW
  UPDATE parent_access SET revoked_at=CONCAT(LEFT(DATE_FORMAT(UTC_TIMESTAMP(3),'%Y-%m-%dT%H:%i:%s.%f'),23),'Z')
  WHERE student_id=OLD.student_id AND guardian_id=OLD.guardian_id AND revoked_at IS NULL
    AND (OLD.student_id<>NEW.student_id OR OLD.guardian_id<>NEW.guardian_id);
