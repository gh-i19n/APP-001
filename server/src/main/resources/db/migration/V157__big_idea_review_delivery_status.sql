ALTER TABLE eventorch.big_idea_review_tokens
    ADD COLUMN delivery_status VARCHAR(16) NOT NULL DEFAULT 'SENT'
    CHECK (delivery_status IN ('PENDING', 'SENT', 'FAILED'));
