ALTER TABLE eventorch.refresh_tokens
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
