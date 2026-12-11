-- Track human moderation safeguards: PII redaction check + company pre-publication notification.

ALTER TABLE brand_reviews ADD COLUMN pii_redacted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE brand_reviews ADD COLUMN company_notified_at INTEGER;
