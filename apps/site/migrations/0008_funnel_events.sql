CREATE TABLE IF NOT EXISTS cta_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  visitor TEXT,
  path TEXT NOT NULL,
  placement TEXT NOT NULL,
  action TEXT NOT NULL,
  tester INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS cta_events_created_at ON cta_events (created_at);
CREATE INDEX IF NOT EXISTS cta_events_path ON cta_events (path, action);

ALTER TABLE early_access ADD COLUMN landing_path TEXT;
ALTER TABLE early_access ADD COLUMN placement TEXT;
