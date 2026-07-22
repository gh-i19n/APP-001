-- ============================================================================
-- V6__refresh_tokens_updated_at.sql
-- RefreshToken now extends BaseEntity, which requires an updated_at column.
-- ============================================================================

ALTER TABLE eventorch.refresh_tokens
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();