CREATE TABLE IF NOT EXISTS lead_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  kind VARCHAR(48) NOT NULL,
  note VARCHAR(2000) NULL,
  from_status VARCHAR(24) NULL,
  to_status VARCHAR(24) NULL,
  details JSON NULL,
  created_at DATETIME(3) NOT NULL,
  KEY ix_lead_events (lead_id, id),
  FOREIGN KEY (lead_id) REFERENCES leads(id),
  FOREIGN KEY (actor_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS trials (
  id CHAR(36) PRIMARY KEY,
  lead_id CHAR(36) NOT NULL,
  teacher_id CHAR(36) NOT NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  status ENUM('scheduled','completed','absent','cancelled') NOT NULL,
  outcome VARCHAR(2000) NULL,
  feedback VARCHAR(2000) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  request_key BINARY(32) NOT NULL,
  fingerprint BINARY(32) NOT NULL,
  created_by CHAR(36) NOT NULL,
  scheduled_lead_id CHAR(36) GENERATED ALWAYS AS (IF(status = 'scheduled', lead_id, NULL)) STORED,
  UNIQUE KEY uq_trials_live_lead (scheduled_lead_id),
  UNIQUE KEY uq_trials_request (created_by, request_key),
  KEY ix_trials_teacher (teacher_id, status, starts_at),
  KEY ix_trials_lead (lead_id, starts_at),
  CHECK (starts_at < ends_at),
  FOREIGN KEY (lead_id) REFERENCES leads(id),
  FOREIGN KEY (teacher_id) REFERENCES users(id),
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE leads
  MODIFY intake_key_hash BINARY(32) NULL,
  MODIFY intake_fingerprint BINARY(32) NULL,
  MODIFY consent_version VARCHAR(32) NULL,
  MODIFY consented_at DATETIME(3) NULL,
  ADD COLUMN next_follow_up_at DATETIME(3) NULL;
