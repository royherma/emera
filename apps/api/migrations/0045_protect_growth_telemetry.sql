-- Protect-first growth telemetry, instant quick-checks, identity handles, and impersonator reports
CREATE TABLE IF NOT EXISTS app_events (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  user_id TEXT,
  anon_id TEXT,
  platform TEXT NOT NULL,
  app_version TEXT,
  event TEXT NOT NULL,
  ref TEXT,
  landing_path TEXT,
  meta_json TEXT,
  tester INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_app_events_created ON app_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_events_event ON app_events(event, created_at DESC);

CREATE TABLE IF NOT EXISTS quick_checks (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  query TEXT NOT NULL,
  normalized TEXT NOT NULL,
  platform TEXT,
  risk_score INTEGER NOT NULL DEFAULT 0,
  signals_json TEXT NOT NULL,
  email TEXT,
  ref TEXT,
  landing_path TEXT,
  tester INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_quick_checks_created ON quick_checks(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quick_checks_norm ON quick_checks(normalized);

CREATE TABLE IF NOT EXISTS identity_handles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  url TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, platform, handle)
);
CREATE INDEX IF NOT EXISTS idx_identity_handles_user ON identity_handles(user_id);

CREATE TABLE IF NOT EXISTS impersonator_reports (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  user_id TEXT,
  reporter_email TEXT,
  target_platform TEXT NOT NULL,
  impersonator_url TEXT NOT NULL,
  impersonator_handle TEXT,
  kind TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  tester INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_impersonator_reports_status ON impersonator_reports(status, created_at DESC);
