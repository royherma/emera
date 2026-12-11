-- Creator brand reviews & Wall of Shame: crowdsourced company reports with private evidence verification.

CREATE TABLE brand_reviews (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  company_slug TEXT NOT NULL,
  company_domain TEXT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  category TEXT NOT NULL,
  deal_value_usd INTEGER,
  summary TEXT NOT NULL,
  details TEXT NOT NULL,
  creator_name TEXT,
  creator_handle TEXT,
  anonymous INTEGER NOT NULL DEFAULT 1,
  contact_email TEXT NOT NULL,
  evidence_count INTEGER NOT NULL DEFAULT 0,
  evidence_verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  mod_note TEXT,
  company_reply TEXT,
  company_replied_at INTEGER,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  me_too_count INTEGER NOT NULL DEFAULT 0,
  submitter_hash TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX brand_reviews_status_created ON brand_reviews (status, created_at DESC);
CREATE INDEX brand_reviews_slug_status ON brand_reviews (company_slug, status);
CREATE INDEX brand_reviews_rating_status ON brand_reviews (rating, status);
CREATE INDEX brand_reviews_rate ON brand_reviews (contact_email, created_at);
CREATE INDEX brand_reviews_submitter_rate ON brand_reviews (submitter_hash, created_at);

CREATE TABLE brand_review_evidence (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL REFERENCES brand_reviews(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX brand_review_evidence_review ON brand_review_evidence (review_id);

CREATE TABLE brand_review_votes (
  review_id TEXT NOT NULL REFERENCES brand_reviews(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  voter_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (review_id, kind, voter_hash)
);
