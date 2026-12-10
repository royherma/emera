CREATE TABLE post_tags (
  post_id TEXT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, tag)
);
CREATE INDEX post_tags_tag ON post_tags (tag, created_at DESC);

CREATE TRIGGER post_tags_ad AFTER DELETE ON posts BEGIN
  DELETE FROM post_tags WHERE post_id = old.id;
END;
