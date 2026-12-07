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
