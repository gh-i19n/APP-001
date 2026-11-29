-- Self-service password reset (docs/changes/draft-password-reset).
--
-- One row per reset link we email. Only the SHA-256 hash of the link's token
-- is stored — the raw token lives only in the user's inbox, so a database
-- leak cannot be replayed into a password change. A row is single-use
-- (used_at is stamped on redemption or when a newer link supersedes it) and
-- short-lived (expires_at). Rows disappear with their user via the cascade.
CREATE TABLE eventorch.password_reset_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES eventorch.users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64) NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_password_reset_tokens_hash UNIQUE (token_hash)
);

CREATE INDEX idx_password_reset_tokens_user ON eventorch.password_reset_tokens(user_id, created_at DESC);
