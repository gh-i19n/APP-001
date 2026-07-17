-- ============================================================================
-- V12__event_brief.sql
-- Event-owned professional brief source text.
-- ============================================================================

ALTER TABLE eventorch.events
ADD COLUMN IF NOT EXISTS brief_raw_text TEXT;

UPDATE eventorch.events
SET
    brief_raw_text = description
WHERE
    brief_raw_text IS NULL
    AND description IS NOT NULL
    AND btrim(description) <> '';