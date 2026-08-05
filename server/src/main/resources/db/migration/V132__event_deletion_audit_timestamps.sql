-- EventDeletionAudit extends the shared timestamped base entity.
ALTER TABLE eventorch.event_deletion_audits
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
