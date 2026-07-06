-- V73: extraction architecture refactor
-- Adds structured resolution modes, field metadata, and batch audit tracking

ALTER TABLE eventorch.planning_issue
    ADD COLUMN IF NOT EXISTS resolution_mode VARCHAR(16),
    ADD COLUMN IF NOT EXISTS resolution_item_type VARCHAR(32),
    ADD COLUMN IF NOT EXISTS gap_type VARCHAR(16);

CREATE TABLE IF NOT EXISTS eventorch.event_field_metadata (
    id              UUID PRIMARY KEY,
    event_id        UUID NOT NULL,
    field_path      VARCHAR(255) NOT NULL,
    source          VARCHAR(24) NOT NULL DEFAULT 'AI_INFERENCE',
    confirmation_status VARCHAR(24) NOT NULL DEFAULT 'PROVISIONAL',
    confidence      NUMERIC(5, 2),
    source_brief_id UUID,
    source_evidence TEXT,
    updated_by      UUID,
    updated_at_meta TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE eventorch.plan_patch
    ADD COLUMN IF NOT EXISTS batch_id UUID;
