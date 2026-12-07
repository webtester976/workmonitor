-- -- ======================================================
-- -- WorkMonitor: FULL schema for a brand-new D1 database
-- -- Safe to run more than once (IF NOT EXISTS everywhere).
-- -- ======================================================

-- CREATE TABLE IF NOT EXISTS employees (
--   id TEXT PRIMARY KEY,
--   first_name TEXT,
--   last_name TEXT,
--   name TEXT NOT NULL,
--   email TEXT NOT NULL UNIQUE,
--   password TEXT NOT NULL,
--   role TEXT NOT NULL DEFAULT 'employee',
--   approved INTEGER NOT NULL DEFAULT 1,
--   created_at TEXT NOT NULL,
--   approved_at TEXT
-- );

-- CREATE TABLE IF NOT EXISTS pending_signups (
--   id TEXT PRIMARY KEY,
--   first_name TEXT,
--   last_name TEXT,
--   name TEXT NOT NULL,
--   email TEXT NOT NULL UNIQUE,
--   password TEXT NOT NULL,
--   requested_at TEXT NOT NULL,
--   status TEXT NOT NULL DEFAULT 'pending'
-- );

-- CREATE TABLE IF NOT EXISTS tracker_time (
--   employee_id TEXT NOT NULL,
--   date_key TEXT NOT NULL,
--   employee_name TEXT,
--   total_seconds INTEGER NOT NULL DEFAULT 0,
--   updated_at TEXT NOT NULL,
--   PRIMARY KEY (employee_id, date_key)
-- );

-- CREATE TABLE IF NOT EXISTS tracker_events (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   event_type TEXT NOT NULL,
--   event_at TEXT NOT NULL,
--   date_key TEXT NOT NULL
-- );

-- CREATE INDEX IF NOT EXISTS idx_tracker_events_employee_date
-- ON tracker_events (employee_id, date_key);

-- CREATE TABLE IF NOT EXISTS capture_settings (
--   id INTEGER PRIMARY KEY CHECK (id = 1),
--   capture_mode TEXT NOT NULL DEFAULT 'random_count_window',
--   capture_window_seconds INTEGER NOT NULL DEFAULT 600,
--   screenshots_per_window INTEGER NOT NULL DEFAULT 5,
--   preset_id TEXT NOT NULL DEFAULT '10m-5',
--   lock_interval_for_employees INTEGER NOT NULL DEFAULT 1,
--   updated_at TEXT NOT NULL
-- );

-- INSERT OR IGNORE INTO capture_settings (
--   id, capture_mode, capture_window_seconds, screenshots_per_window,
--   preset_id, lock_interval_for_employees, updated_at
-- )
-- VALUES (1, 'random_count_window', 600, 5, '10m-5', 1, datetime('now'));

-- CREATE TABLE IF NOT EXISTS admins (
--   id TEXT PRIMARY KEY,
--   name TEXT NOT NULL,
--   email TEXT NOT NULL UNIQUE,
--   password_hash TEXT NOT NULL,
--   password_salt TEXT NOT NULL,
--   iterations INTEGER NOT NULL DEFAULT 100000,
--   active INTEGER NOT NULL DEFAULT 1,
--   created_at TEXT NOT NULL,
--   last_login_at TEXT
-- );

-- CREATE TABLE IF NOT EXISTS admin_sessions (
--   id TEXT PRIMARY KEY,
--   admin_id TEXT NOT NULL,
--   token_hash TEXT NOT NULL UNIQUE,
--   created_at TEXT NOT NULL,
--   expires_at TEXT NOT NULL,
--   last_used_at TEXT NOT NULL
-- );

-- CREATE TABLE IF NOT EXISTS screenshot_index (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   email TEXT,
--   date_key TEXT NOT NULL,
--   file_name TEXT NOT NULL,
--   storage_key TEXT NOT NULL UNIQUE,
--   content_type TEXT NOT NULL DEFAULT 'image/webp',
--   uploaded_at TEXT NOT NULL
-- );

-- CREATE INDEX IF NOT EXISTS idx_screenshot_index_employee_date
-- ON screenshot_index (employee_id, date_key);

-- CREATE INDEX IF NOT EXISTS idx_screenshot_index_uploaded
-- ON screenshot_index (uploaded_at, id);

-- CREATE TABLE IF NOT EXISTS upload_errors (
--   id INTEGER PRIMARY KEY AUTOINCREMENT,
--   at TEXT NOT NULL,
--   employee_id TEXT,
--   message TEXT,
--   failed_count INTEGER,
--   uploaded_count INTEGER
-- );

-- CREATE TABLE IF NOT EXISTS activity_snapshots (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   date_key TEXT NOT NULL,
--   screenshot_key TEXT NOT NULL,
--   captured_at TEXT NOT NULL,
--   mouse_moves INTEGER NOT NULL DEFAULT 0,
--   mouse_clicks INTEGER NOT NULL DEFAULT 0,
--   key_presses INTEGER NOT NULL DEFAULT 0,
--   active_seconds INTEGER NOT NULL DEFAULT 0,
--   tracked_seconds INTEGER NOT NULL DEFAULT 0,
--   created_at TEXT NOT NULL,
--   UNIQUE(employee_id, date_key, screenshot_key)
-- );

-- CREATE TABLE IF NOT EXISTS forgotten_time_requests (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   employee_email TEXT,
--   date_key TEXT NOT NULL,
--   from_time TEXT NOT NULL,
--   to_time TEXT NOT NULL,
--   requested_seconds INTEGER NOT NULL DEFAULT 0,
--   approved_seconds INTEGER NOT NULL DEFAULT 0,
--   reason TEXT NOT NULL,
--   status TEXT NOT NULL DEFAULT 'pending',
--   created_at TEXT NOT NULL,
--   reviewed_at TEXT,
--   reviewed_by TEXT,
--   review_reason TEXT
-- );

-- CREATE INDEX IF NOT EXISTS idx_ftr_employee_date
-- ON forgotten_time_requests (employee_id, date_key);

-- CREATE INDEX IF NOT EXISTS idx_ftr_status
-- ON forgotten_time_requests (status);

-- -- 11th feature: Broadcast Messages (admin publishes, employees acknowledge)
-- CREATE TABLE IF NOT EXISTS broadcast_messages (
--   id TEXT PRIMARY KEY,
--   title TEXT NOT NULL,
--   message TEXT NOT NULL,
--   priority TEXT NOT NULL DEFAULT 'general',
--   status TEXT NOT NULL DEFAULT 'published',
--   created_at TEXT NOT NULL,
--   created_by TEXT,
--   archived_at TEXT
-- );
-- CREATE INDEX IF NOT EXISTS idx_bm_status_created ON broadcast_messages (status, created_at);

-- CREATE TABLE IF NOT EXISTS broadcast_acks (
--   message_id TEXT NOT NULL,
--   employee_id TEXT NOT NULL,
--   acknowledged_at TEXT NOT NULL,
--   PRIMARY KEY (message_id, employee_id)
-- );
-- CREATE INDEX IF NOT EXISTS idx_ba_employee ON broadcast_acks (employee_id);
-- -----------------------------------------------------------------------------------------------
-- ======================================================
-- WorkMonitor: FULL schema for a brand-new D1 database
-- Safe to run more than once (IF NOT EXISTS everywhere).
-- ======================================================

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  first_name TEXT,
  last_name TEXT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee',
  approved INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  approved_at TEXT
);

CREATE TABLE IF NOT EXISTS pending_signups (
  id TEXT PRIMARY KEY,
  first_name TEXT,
  last_name TEXT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  requested_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS tracker_time (
  employee_id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  employee_name TEXT,
  total_seconds INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (employee_id, date_key)
);

CREATE TABLE IF NOT EXISTS tracker_events (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  employee_name TEXT,
  event_type TEXT NOT NULL,
  event_at TEXT NOT NULL,
  date_key TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tracker_events_employee_date
ON tracker_events (employee_id, date_key);

CREATE TABLE IF NOT EXISTS capture_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  capture_mode TEXT NOT NULL DEFAULT 'random_count_window',
  capture_window_seconds INTEGER NOT NULL DEFAULT 600,
  screenshots_per_window INTEGER NOT NULL DEFAULT 5,
  preset_id TEXT NOT NULL DEFAULT '10m-5',
  lock_interval_for_employees INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO capture_settings (
  id, capture_mode, capture_window_seconds, screenshots_per_window,
  preset_id, lock_interval_for_employees, updated_at
)
VALUES (1, 'random_count_window', 600, 5, '10m-5', 1, datetime('now'));

CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  iterations INTEGER NOT NULL DEFAULT 100000,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_used_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS screenshot_index (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  employee_name TEXT,
  email TEXT,
  date_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL DEFAULT 'image/webp',
  uploaded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_screenshot_index_employee_date
ON screenshot_index (employee_id, date_key);

CREATE INDEX IF NOT EXISTS idx_screenshot_index_uploaded
ON screenshot_index (uploaded_at, id);

CREATE TABLE IF NOT EXISTS upload_errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  employee_id TEXT,
  message TEXT,
  failed_count INTEGER,
  uploaded_count INTEGER
);

CREATE TABLE IF NOT EXISTS activity_snapshots (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  employee_name TEXT,
  date_key TEXT NOT NULL,
  screenshot_key TEXT NOT NULL,
  captured_at TEXT NOT NULL,
  mouse_moves INTEGER NOT NULL DEFAULT 0,
  mouse_clicks INTEGER NOT NULL DEFAULT 0,
  key_presses INTEGER NOT NULL DEFAULT 0,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  tracked_seconds INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(employee_id, date_key, screenshot_key)
);

CREATE TABLE IF NOT EXISTS forgotten_time_requests (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  employee_name TEXT,
  employee_email TEXT,
  date_key TEXT NOT NULL,
  from_time TEXT NOT NULL,
  to_time TEXT NOT NULL,
  requested_seconds INTEGER NOT NULL DEFAULT 0,
  approved_seconds INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT,
  review_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_ftr_employee_date
ON forgotten_time_requests (employee_id, date_key);

CREATE INDEX IF NOT EXISTS idx_ftr_status
ON forgotten_time_requests (status);

-- 11th feature: Broadcast Messages (admin publishes, employees acknowledge)
CREATE TABLE IF NOT EXISTS broadcast_messages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'published',
  created_at TEXT NOT NULL,
  created_by TEXT,
  archived_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_bm_status_created ON broadcast_messages (status, created_at);

CREATE TABLE IF NOT EXISTS broadcast_acks (
  message_id TEXT NOT NULL,
  employee_id TEXT NOT NULL,
  acknowledged_at TEXT NOT NULL,
  PRIMARY KEY (message_id, employee_id)
);
CREATE INDEX IF NOT EXISTS idx_ba_employee ON broadcast_acks (employee_id);

-- 13th feature: Daily Task-wise Work Tracking
-- Additive only. Safe to run more than once. Does NOT alter any existing table.

-- One row per continuous stretch of work on one task. ended_at IS NULL = currently running.
CREATE TABLE IF NOT EXISTS task_intervals (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  task_name TEXT NOT NULL,
  started_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_task_intervals_employee_start ON task_intervals (employee_id, started_at);
-- At most ONE open interval per employee => overlapping task time is impossible.
CREATE UNIQUE INDEX IF NOT EXISTS idx_task_intervals_one_open ON task_intervals (employee_id) WHERE ended_at IS NULL;

-- Which task was active when each screenshot was captured (one row per screenshot).
CREATE TABLE IF NOT EXISTS screenshot_tasks (
  employee_id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  screenshot_key TEXT NOT NULL,
  task_name TEXT NOT NULL,
  PRIMARY KEY (employee_id, date_key, screenshot_key)
);

-- 14th feature: Timer Event History
-- Additive only. Safe to run more than once. Does NOT alter any existing table.
-- Events themselves use the existing tracker_events table (already in schema.sql).

-- Current timer session state per employee. Lets the API accept only valid
-- transitions (no Pause while paused, no Resume while running, no Stop while stopped).
CREATE TABLE IF NOT EXISTS timer_event_state (
  employee_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'stopped',
  date_key TEXT NOT NULL DEFAULT '',
  last_event_type TEXT NOT NULL DEFAULT '',
  last_event_at TEXT NOT NULL DEFAULT ''
);

-- -- ======================================================
-- -- WorkMonitor: FULL schema for a brand-new D1 database
-- -- Safe to run more than once (IF NOT EXISTS everywhere).
-- -- ======================================================

-- CREATE TABLE IF NOT EXISTS employees (
--   id TEXT PRIMARY KEY,
--   first_name TEXT,
--   last_name TEXT,
--   name TEXT NOT NULL,
--   email TEXT NOT NULL UNIQUE,
--   password TEXT NOT NULL,
--   role TEXT NOT NULL DEFAULT 'employee',
--   approved INTEGER NOT NULL DEFAULT 1,
--   created_at TEXT NOT NULL,
--   approved_at TEXT
-- );

-- CREATE TABLE IF NOT EXISTS pending_signups (
--   id TEXT PRIMARY KEY,
--   first_name TEXT,
--   last_name TEXT,
--   name TEXT NOT NULL,
--   email TEXT NOT NULL UNIQUE,
--   password TEXT NOT NULL,
--   requested_at TEXT NOT NULL,
--   status TEXT NOT NULL DEFAULT 'pending'
-- );

-- CREATE TABLE IF NOT EXISTS tracker_time (
--   employee_id TEXT NOT NULL,
--   date_key TEXT NOT NULL,
--   employee_name TEXT,
--   total_seconds INTEGER NOT NULL DEFAULT 0,
--   updated_at TEXT NOT NULL,
--   PRIMARY KEY (employee_id, date_key)
-- );

-- CREATE TABLE IF NOT EXISTS tracker_events (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   event_type TEXT NOT NULL,
--   event_at TEXT NOT NULL,
--   date_key TEXT NOT NULL
-- );

-- CREATE INDEX IF NOT EXISTS idx_tracker_events_employee_date
-- ON tracker_events (employee_id, date_key);

-- CREATE TABLE IF NOT EXISTS capture_settings (
--   id INTEGER PRIMARY KEY CHECK (id = 1),
--   capture_mode TEXT NOT NULL DEFAULT 'random_count_window',
--   capture_window_seconds INTEGER NOT NULL DEFAULT 600,
--   screenshots_per_window INTEGER NOT NULL DEFAULT 5,
--   preset_id TEXT NOT NULL DEFAULT '10m-5',
--   lock_interval_for_employees INTEGER NOT NULL DEFAULT 1,
--   updated_at TEXT NOT NULL
-- );

-- INSERT OR IGNORE INTO capture_settings (
--   id, capture_mode, capture_window_seconds, screenshots_per_window,
--   preset_id, lock_interval_for_employees, updated_at
-- )
-- VALUES (1, 'random_count_window', 600, 5, '10m-5', 1, datetime('now'));

-- CREATE TABLE IF NOT EXISTS admins (
--   id TEXT PRIMARY KEY,
--   name TEXT NOT NULL,
--   email TEXT NOT NULL UNIQUE,
--   password_hash TEXT NOT NULL,
--   password_salt TEXT NOT NULL,
--   iterations INTEGER NOT NULL DEFAULT 100000,
--   active INTEGER NOT NULL DEFAULT 1,
--   created_at TEXT NOT NULL,
--   last_login_at TEXT
-- );

-- CREATE TABLE IF NOT EXISTS admin_sessions (
--   id TEXT PRIMARY KEY,
--   admin_id TEXT NOT NULL,
--   token_hash TEXT NOT NULL UNIQUE,
--   created_at TEXT NOT NULL,
--   expires_at TEXT NOT NULL,
--   last_used_at TEXT NOT NULL
-- );

-- CREATE TABLE IF NOT EXISTS screenshot_index (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   email TEXT,
--   date_key TEXT NOT NULL,
--   file_name TEXT NOT NULL,
--   storage_key TEXT NOT NULL UNIQUE,
--   content_type TEXT NOT NULL DEFAULT 'image/webp',
--   uploaded_at TEXT NOT NULL
-- );

-- CREATE INDEX IF NOT EXISTS idx_screenshot_index_employee_date
-- ON screenshot_index (employee_id, date_key);

-- CREATE INDEX IF NOT EXISTS idx_screenshot_index_uploaded
-- ON screenshot_index (uploaded_at, id);

-- CREATE TABLE IF NOT EXISTS upload_errors (
--   id INTEGER PRIMARY KEY AUTOINCREMENT,
--   at TEXT NOT NULL,
--   employee_id TEXT,
--   message TEXT,
--   failed_count INTEGER,
--   uploaded_count INTEGER
-- );

-- CREATE TABLE IF NOT EXISTS activity_snapshots (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   date_key TEXT NOT NULL,
--   screenshot_key TEXT NOT NULL,
--   captured_at TEXT NOT NULL,
--   mouse_moves INTEGER NOT NULL DEFAULT 0,
--   mouse_clicks INTEGER NOT NULL DEFAULT 0,
--   key_presses INTEGER NOT NULL DEFAULT 0,
--   active_seconds INTEGER NOT NULL DEFAULT 0,
--   tracked_seconds INTEGER NOT NULL DEFAULT 0,
--   created_at TEXT NOT NULL,
--   UNIQUE(employee_id, date_key, screenshot_key)
-- );

-- CREATE TABLE IF NOT EXISTS forgotten_time_requests (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   employee_name TEXT,
--   employee_email TEXT,
--   date_key TEXT NOT NULL,
--   from_time TEXT NOT NULL,
--   to_time TEXT NOT NULL,
--   requested_seconds INTEGER NOT NULL DEFAULT 0,
--   approved_seconds INTEGER NOT NULL DEFAULT 0,
--   reason TEXT NOT NULL,
--   status TEXT NOT NULL DEFAULT 'pending',
--   created_at TEXT NOT NULL,
--   reviewed_at TEXT,
--   reviewed_by TEXT,
--   review_reason TEXT
-- );

-- CREATE INDEX IF NOT EXISTS idx_ftr_employee_date
-- ON forgotten_time_requests (employee_id, date_key);

-- CREATE INDEX IF NOT EXISTS idx_ftr_status
-- ON forgotten_time_requests (status);

-- -- 11th feature: Broadcast Messages (admin publishes, employees acknowledge)
-- CREATE TABLE IF NOT EXISTS broadcast_messages (
--   id TEXT PRIMARY KEY,
--   title TEXT NOT NULL,
--   message TEXT NOT NULL,
--   priority TEXT NOT NULL DEFAULT 'general',
--   status TEXT NOT NULL DEFAULT 'published',
--   created_at TEXT NOT NULL,
--   created_by TEXT,
--   archived_at TEXT
-- );
-- CREATE INDEX IF NOT EXISTS idx_bm_status_created ON broadcast_messages (status, created_at);

-- CREATE TABLE IF NOT EXISTS broadcast_acks (
--   message_id TEXT NOT NULL,
--   employee_id TEXT NOT NULL,
--   acknowledged_at TEXT NOT NULL,
--   PRIMARY KEY (message_id, employee_id)
-- );
-- CREATE INDEX IF NOT EXISTS idx_ba_employee ON broadcast_acks (employee_id);

-- -- 13th feature: Daily Task-wise Work Tracking
-- -- Additive only. Safe to run more than once. Does NOT alter any existing table.

-- -- One row per continuous stretch of work on one task. ended_at IS NULL = currently running.
-- CREATE TABLE IF NOT EXISTS task_intervals (
--   id TEXT PRIMARY KEY,
--   employee_id TEXT NOT NULL,
--   task_name TEXT NOT NULL,
--   started_at TEXT NOT NULL,
--   last_seen_at TEXT NOT NULL,
--   ended_at TEXT
-- );
-- CREATE INDEX IF NOT EXISTS idx_task_intervals_employee_start ON task_intervals (employee_id, started_at);
-- -- At most ONE open interval per employee => overlapping task time is impossible.
-- CREATE UNIQUE INDEX IF NOT EXISTS idx_task_intervals_one_open ON task_intervals (employee_id) WHERE ended_at IS NULL;

-- -- Which task was active when each screenshot was captured (one row per screenshot).
-- CREATE TABLE IF NOT EXISTS screenshot_tasks (
--   employee_id TEXT NOT NULL,
--   date_key TEXT NOT NULL,
--   screenshot_key TEXT NOT NULL,
--   task_name TEXT NOT NULL,
--   PRIMARY KEY (employee_id, date_key, screenshot_key)
-- );
