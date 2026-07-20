ALTER TABLE eventorch.big_idea_review_tokens
ADD COLUMN review_type VARCHAR(32) NOT NULL DEFAULT 'BIG_IDEA',
ADD COLUMN snapshot_json TEXT;

CREATE INDEX idx_client_review_tokens_type ON eventorch.big_idea_review_tokens (
    plan_id,
    review_type,
    created_at DESC
);