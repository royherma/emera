ALTER TABLE posts ADD COLUMN draft INTEGER NOT NULL DEFAULT 0;
CREATE INDEX posts_drafts ON posts (user_id, created_at DESC) WHERE draft = 1;
