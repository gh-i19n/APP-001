-- ============================================================================
-- V5__add_missing_updated_at.sql
-- V4 inadvertently created `dependencies` and `blueprint_review_items` without
-- the `updated_at` column required by BaseEntity. This migration adds them.
-- ============================================================================

ALTER TABLE eventorch.dependencies
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE eventorch.blueprint_review_items
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
