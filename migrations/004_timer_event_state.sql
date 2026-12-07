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
