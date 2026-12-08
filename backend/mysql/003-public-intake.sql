CREATE TABLE IF NOT EXISTS programs (
  id CHAR(36) PRIMARY KEY,
  code VARCHAR(48) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name_vi VARCHAR(160) NOT NULL,
  name_en VARCHAR(160) NOT NULL,
  state ENUM('active', 'retired') NOT NULL DEFAULT 'active',
  published_at DATETIME(3) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leads (
  id CHAR(36) PRIMARY KEY,
  reference VARCHAR(48) NOT NULL UNIQUE,
  intake_key_hash BINARY(32) NOT NULL UNIQUE,
  intake_fingerprint BINARY(32) NOT NULL,
  contact_name VARCHAR(120) NOT NULL,
  channel VARCHAR(254) NOT NULL,
  learner_name VARCHAR(120) NULL,
  availability VARCHAR(240) NULL,
  program_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NULL,
  source VARCHAR(100) NOT NULL,
  locale CHAR(2) NOT NULL,
  status VARCHAR(24) NOT NULL,
  consent_version VARCHAR(32) NOT NULL,
  consented_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY ix_leads_owner_status (owner_id, status, created_at),
  CONSTRAINT fk_leads_program FOREIGN KEY (program_id) REFERENCES programs(id),
  CONSTRAINT fk_leads_owner FOREIGN KEY (owner_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
