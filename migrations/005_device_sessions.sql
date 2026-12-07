-- Feature 15: one active timer device per employee.
CREATE TABLE IF NOT EXISTS device_timer_sessions (
  employee_id TEXT PRIMARY KEY,
  device_id   TEXT NOT NULL,
  version     INTEGER NOT NULL DEFAULT 1,
  state       TEXT NOT NULL DEFAULT 'stopped',
  last_seen   INTEGER NOT NULL,
  updated_at  TEXT NOT NULL
);