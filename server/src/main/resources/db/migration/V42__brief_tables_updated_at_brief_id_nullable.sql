-- Phase 3: make brief_id optional on plans (dropping in Phase 4 entirely)
--          add updated_at to append-only pipeline tables (required by BaseEntity)

ALTER TABLE eventorch.corporate_event_plans ALTER COLUMN brief_id DROP NOT NULL;

ALTER TABLE eventorch.brief_documents
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE eventorch.brief_analyses
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
