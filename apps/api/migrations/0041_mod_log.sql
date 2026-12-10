CREATE TABLE mod_actions (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  action TEXT NOT NULL,
  target_kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  target_handle TEXT,
  affected_user_id TEXT,
  rule TEXT NOT NULL,
  reason TEXT NOT NULL,
  moderator_role TEXT NOT NULL,
  appeal_of TEXT REFERENCES mod_actions (id)
);
CREATE INDEX mod_actions_newest ON mod_actions (created_at DESC, id DESC);
CREATE INDEX mod_actions_appeal_of ON mod_actions (appeal_of);

CREATE TABLE appeals (
  id TEXT PRIMARY KEY,
  action_id TEXT NOT NULL UNIQUE REFERENCES mod_actions (id),
  user_id TEXT NOT NULL REFERENCES users (id),
  text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  decision_reason TEXT
);
CREATE INDEX appeals_open ON appeals (status, created_at);

ALTER TABLE notifications ADD COLUMN mod_action_id TEXT;
