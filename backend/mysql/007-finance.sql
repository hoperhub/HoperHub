CREATE TABLE IF NOT EXISTS finance_lock (
  id TINYINT PRIMARY KEY
) ENGINE=InnoDB;
INSERT IGNORE INTO finance_lock VALUES (1);

CREATE TABLE IF NOT EXISTS tuition_plans (
  id CHAR(36) PRIMARY KEY,
  program_id CHAR(36) NOT NULL,
  currency ENUM('VND','USD') NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  valid_from DATE NOT NULL,
  valid_to DATE NULL,
  CHECK (amount > 0 AND (currency <> 'VND' OR amount = TRUNCATE(amount,0))),
  CHECK (valid_to IS NULL OR valid_to > valid_from),
  KEY (program_id,currency,valid_from),
  FOREIGN KEY (program_id) REFERENCES programs(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invoices (
  id CHAR(36) PRIMARY KEY,
  enrollment_id CHAR(36) NOT NULL,
  period CHAR(7) NOT NULL,
  due_on DATE NOT NULL,
  currency ENUM('VND','USD') NOT NULL,
  total DECIMAL(18,2) NOT NULL,
  number VARCHAR(48) NULL UNIQUE,
  issued_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY (enrollment_id,period),
  KEY (period,currency),
  CHECK (total >= 0 AND (currency <> 'VND' OR total = TRUNCATE(total,0))),
  CHECK ((number IS NULL) = (issued_at IS NULL)),
  FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invoice_items (
  id CHAR(36) PRIMARY KEY,
  invoice_id CHAR(36) NOT NULL,
  tuition_plan_id CHAR(36) NULL,
  kind ENUM('TUITION','DISCOUNT') NOT NULL,
  description VARCHAR(240) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  approved_by CHAR(36) NULL,
  UNIQUE KEY (invoice_id,kind),
  CHECK ((kind='TUITION' AND amount > 0 AND tuition_plan_id IS NOT NULL AND approved_by IS NULL) OR
         (kind='DISCOUNT' AND amount < 0 AND tuition_plan_id IS NULL AND approved_by IS NOT NULL)),
  FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  FOREIGN KEY (tuition_plan_id) REFERENCES tuition_plans(id),
  FOREIGN KEY (approved_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payments (
  id CHAR(36) PRIMARY KEY,
  payer_guardian_id CHAR(36) NULL,
  payer_name VARCHAR(160) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  currency ENUM('VND','USD') NOT NULL,
  method ENUM('cash','transfer') NOT NULL,
  reference VARCHAR(120) NULL,
  transfer_reference VARCHAR(120) GENERATED ALWAYS AS (IF(method='transfer',reference,NULL)) STORED,
  received_on DATE NOT NULL,
  created_by CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  confirmed_by CHAR(36) NULL,
  confirmed_at DATETIME(3) NULL,
  UNIQUE KEY (currency,transfer_reference),
  CHECK (amount > 0 AND (currency <> 'VND' OR amount = TRUNCATE(amount,0))),
  CHECK (method <> 'transfer' OR reference IS NOT NULL),
  CHECK ((confirmed_by IS NULL) = (confirmed_at IS NULL)),
  FOREIGN KEY (payer_guardian_id) REFERENCES guardians(id),
  FOREIGN KEY (created_by) REFERENCES users(id),
  FOREIGN KEY (confirmed_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payment_allocations (
  id CHAR(36) PRIMARY KEY,
  payment_id CHAR(36) NOT NULL,
  invoice_id CHAR(36) NOT NULL,
  batch_id CHAR(36) NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  created_by CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY (batch_id,invoice_id),
  KEY (invoice_id,created_at),
  KEY (payment_id,created_at),
  CHECK (amount > 0),
  FOREIGN KEY (payment_id) REFERENCES payments(id),
  FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS finance_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  target_type ENUM('plan','invoice','payment') NOT NULL,
  target_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  action VARCHAR(32) NOT NULL,
  details JSON NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY (target_type,target_id,id),
  FOREIGN KEY (actor_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS finance_requests (
  actor_id CHAR(36) NOT NULL,
  operation VARCHAR(96) NOT NULL,
  request_hash BINARY(32) NOT NULL,
  fingerprint BINARY(32) NOT NULL,
  result JSON NOT NULL,
  PRIMARY KEY (actor_id,operation,request_hash),
  FOREIGN KEY (actor_id) REFERENCES users(id)
) ENGINE=InnoDB;
