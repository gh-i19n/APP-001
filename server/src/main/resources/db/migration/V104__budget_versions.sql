-- Immutable budget version snapshots, following the house version-snapshot
-- idiom (see V100 budget_estimate_versions): a version is captured from the
-- BUDGET approval's own snapshot_json at the moment the client approves, so
-- the stored version is exactly what was approved. The budget then locks;
-- reopening and re-approving produces version N+1.

CREATE TABLE budget_versions (
    id UUID NOT NULL PRIMARY KEY,
    event_budget_id UUID NOT NULL REFERENCES event_budgets (id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    snapshot_json TEXT NOT NULL,
    approval_id UUID,
    approved_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_budget_versions_number UNIQUE (event_budget_id, version_number)
);

CREATE INDEX idx_budget_versions_budget_id ON budget_versions (event_budget_id);

ALTER TABLE event_budgets
    ADD COLUMN latest_version_number INT NOT NULL DEFAULT 0;

ALTER TABLE event_budgets
    ADD COLUMN latest_approved_version_id UUID;
