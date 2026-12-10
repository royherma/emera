CREATE TABLE reposts (
  user_id TEXT NOT NULL REFERENCES users (id),
  post_id TEXT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, post_id)
);
CREATE INDEX reposts_user ON reposts (user_id, created_at DESC);
CREATE INDEX reposts_post ON reposts (post_id, created_at DESC);
