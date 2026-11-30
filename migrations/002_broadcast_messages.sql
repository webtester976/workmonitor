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
