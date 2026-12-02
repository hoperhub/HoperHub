CREATE TABLE scale_documents (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), filename TEXT NOT NULL, media_type TEXT NOT NULL,
  contents BLOB NOT NULL, checksum TEXT NOT NULL, UNIQUE(owner,checksum)
);
CREATE TABLE expenses (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, incurred_on TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>0), document_id TEXT NOT NULL REFERENCES scale_documents(id),
  owner TEXT NOT NULL REFERENCES users(id), approver TEXT REFERENCES users(id),
  state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','submitted','approved','returned')),
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX expenses_by_date ON expenses(incurred_on,state);
CREATE TABLE teacher_rates (
  id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL REFERENCES teachers(id), starts TEXT NOT NULL,
  basis TEXT NOT NULL CHECK(basis IN ('session','hour')), amount INTEGER NOT NULL CHECK(amount>0),
  actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, UNIQUE(teacher_id,starts)
);
CREATE TABLE payroll_periods (
  id TEXT PRIMARY KEY, period TEXT NOT NULL UNIQUE, owner TEXT NOT NULL REFERENCES users(id),
  approver TEXT REFERENCES users(id), state TEXT NOT NULL DEFAULT 'draft'
    CHECK(state IN ('draft','submitted','approved','returned')), version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE payroll_lines (
  period_id TEXT NOT NULL REFERENCES payroll_periods(id), session_id TEXT NOT NULL REFERENCES class_sessions(id),
  teacher_id TEXT NOT NULL REFERENCES teachers(id), teacher_name TEXT NOT NULL, class_name TEXT NOT NULL,
  starts TEXT NOT NULL, ends TEXT NOT NULL, kind TEXT NOT NULL,
  rate_id TEXT NOT NULL REFERENCES teacher_rates(id), basis TEXT NOT NULL, rate_amount INTEGER NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>=0), PRIMARY KEY(period_id,session_id)
);
CREATE TABLE payroll_adjustments (
  id TEXT PRIMARY KEY, period_id TEXT NOT NULL REFERENCES payroll_periods(id),
  session_id TEXT NOT NULL REFERENCES class_sessions(id), delta INTEGER NOT NULL CHECK(delta<>0),
  reason TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL,
  voided_at TEXT, voided_by TEXT REFERENCES users(id), void_reason TEXT
);
CREATE TABLE approval_decisions (
  id INTEGER PRIMARY KEY, expense_id TEXT REFERENCES expenses(id), payroll_id TEXT REFERENCES payroll_periods(id),
  action TEXT NOT NULL CHECK(action IN ('submit','approve','return')), actor TEXT NOT NULL REFERENCES users(id),
  approver TEXT NOT NULL REFERENCES users(id), reason TEXT NOT NULL, at TEXT NOT NULL, version INTEGER NOT NULL,
  CHECK((expense_id IS NULL)<>(payroll_id IS NULL))
);

UPDATE parent_access SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE revoked_at IS NULL AND NOT EXISTS (
  SELECT 1 FROM student_guardians sg
  WHERE sg.student_id=parent_access.student_id AND sg.guardian_id=parent_access.guardian_id
);
CREATE TRIGGER revoke_parent_on_relation_removal AFTER DELETE ON student_guardians
BEGIN
  UPDATE parent_access SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
  WHERE student_id=OLD.student_id AND guardian_id=OLD.guardian_id AND revoked_at IS NULL;
END;
CREATE TRIGGER revoke_parent_on_relation_change AFTER UPDATE OF student_id,guardian_id ON student_guardians
WHEN OLD.student_id<>NEW.student_id OR OLD.guardian_id<>NEW.guardian_id
BEGIN
  UPDATE parent_access SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
  WHERE student_id=OLD.student_id AND guardian_id=OLD.guardian_id AND revoked_at IS NULL;
END;

CREATE TABLE notification_policies (
  event_type TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, audience TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'inbox' CHECK(channel IN ('inbox','sandbox')), hours INTEGER NOT NULL CHECK(hours BETWEEN 0 AND 168)
);
INSERT INTO notification_policies(event_type,audience,hours) VALUES
  ('trial','teacher',24),('lesson','teacher',24),('attendance','teacher',2),('tuition','parent',48),('report','parent',0);
CREATE TABLE notification_jobs (
  id TEXT PRIMARY KEY, event_type TEXT NOT NULL REFERENCES notification_policies(event_type), event_key TEXT NOT NULL,
  recipient TEXT NOT NULL REFERENCES users(id), student_id TEXT REFERENCES students(id), channel TEXT NOT NULL,
  due_at TEXT NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sent','failed','cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, updated_at TEXT NOT NULL, read_at TEXT,
  UNIQUE(event_type,event_key,recipient)
);
CREATE INDEX notifications_due ON notification_jobs(state,due_at);
CREATE INDEX notifications_recipient ON notification_jobs(recipient,channel,state);
CREATE TABLE notification_attempts (
  id INTEGER PRIMARY KEY, job_id TEXT NOT NULL REFERENCES notification_jobs(id), outcome TEXT NOT NULL,
  reason TEXT, at TEXT NOT NULL
);

CREATE TABLE integration_settings (
  provider TEXT PRIMARY KEY, available INTEGER NOT NULL CHECK(available IN (0,1))
);
INSERT INTO integration_settings VALUES ('sandbox',1);
CREATE TABLE integration_events (
  id TEXT PRIMARY KEY, provider TEXT NOT NULL, kind TEXT NOT NULL, source_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL, payload TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending'
    CHECK(state IN ('pending','synced','failed','superseded')),
  attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, actor TEXT NOT NULL REFERENCES users(id), updated_at TEXT NOT NULL,
  UNIQUE(provider,kind,source_id,fingerprint)
);
CREATE TABLE integration_attempts (
  id INTEGER PRIMARY KEY, event_id TEXT NOT NULL REFERENCES integration_events(id), outcome TEXT NOT NULL,
  reason TEXT, provider_event_id TEXT, at TEXT NOT NULL
);
CREATE TABLE sandbox_calendar (
  source_id TEXT PRIMARY KEY REFERENCES class_sessions(id), event_id TEXT NOT NULL REFERENCES integration_events(id),
  provider_event_id TEXT NOT NULL UNIQUE, payload TEXT NOT NULL, confirmed_at TEXT NOT NULL
);
