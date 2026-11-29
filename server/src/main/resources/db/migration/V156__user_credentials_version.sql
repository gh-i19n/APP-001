ALTER TABLE eventorch.users
    ADD COLUMN credentials_version BIGINT NOT NULL DEFAULT 0;
