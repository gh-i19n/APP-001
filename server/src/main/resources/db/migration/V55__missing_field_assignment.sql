ALTER TABLE eventorch.missing_fields
    ADD COLUMN assigned_to UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    ADD COLUMN assigned_by UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    ADD COLUMN assigned_at TIMESTAMPTZ;

CREATE INDEX idx_missing_fields_assigned_to
    ON eventorch.missing_fields(assigned_to)
    WHERE assigned_to IS NOT NULL;
