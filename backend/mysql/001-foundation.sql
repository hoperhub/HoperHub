CREATE TABLE IF NOT EXISTS roles (
  id VARCHAR(32) PRIMARY KEY
) ENGINE=InnoDB;

INSERT IGNORE INTO roles (id)
VALUES ('admin'), ('ceo'), ('academic'), ('admissions'), ('finance'), ('teacher');

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id VARCHAR(32) NOT NULL,
  status ENUM('active', 'locked') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS login_sessions (
  token_hash BINARY(32) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  csrf_nonce BINARY(32) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  KEY ix_sessions_user (user_id),
  KEY ix_sessions_expiry (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
