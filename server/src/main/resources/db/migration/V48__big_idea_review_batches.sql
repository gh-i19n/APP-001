ALTER TABLE eventorch.big_idea_review_tokens
    ADD COLUMN batch_id UUID;

UPDATE eventorch.big_idea_review_tokens
SET batch_id = id
WHERE batch_id IS NULL;

ALTER TABLE eventorch.big_idea_review_tokens
    ALTER COLUMN batch_id SET NOT NULL;

CREATE INDEX idx_big_idea_review_tokens_batch
    ON eventorch.big_idea_review_tokens(plan_id, batch_id);
