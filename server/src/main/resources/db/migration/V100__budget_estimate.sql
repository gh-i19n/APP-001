-- Concept-stage budget estimate engine: an AI-derived bottom-up estimate
-- compared against the planner's given budget, reviewed and approved by the
-- planner before it enters the Concept Approval package. Advisory only — it
-- never mutates event_budgets. One estimate per plan; approved figures are
-- snapshotted immutably into budget_estimate_versions.

CREATE TABLE budget_estimates (
    id                    UUID          NOT NULL PRIMARY KEY,
    plan_id               UUID          NOT NULL UNIQUE,
    event_id              UUID          NOT NULL,
    status                VARCHAR(20)   NOT NULL DEFAULT 'GENERATED',
    draft_json            TEXT          NOT NULL,
    given_budget_snapshot NUMERIC(20, 2),
    latest_version_number INT           NOT NULL DEFAULT 0,
    latest_approved_version_id UUID,
    generated_by          UUID,
    approved_by           UUID,
    version               BIGINT        NOT NULL DEFAULT 0,
    created_at            TIMESTAMPTZ   NOT NULL,
    updated_at            TIMESTAMPTZ   NOT NULL
);

CREATE INDEX idx_budget_estimates_event_id ON budget_estimates(event_id);

CREATE TABLE budget_estimate_versions (
    id                    UUID          NOT NULL PRIMARY KEY,
    estimate_id           UUID          NOT NULL REFERENCES budget_estimates(id) ON DELETE CASCADE,
    version_number        INT           NOT NULL,
    snapshot_json         TEXT          NOT NULL,
    given_budget_snapshot NUMERIC(20, 2),
    approved_by           UUID          NOT NULL,
    approved_at           TIMESTAMPTZ   NOT NULL,
    created_at            TIMESTAMPTZ   NOT NULL,
    updated_at            TIMESTAMPTZ   NOT NULL
);

CREATE INDEX idx_budget_estimate_versions_estimate_id ON budget_estimate_versions(estimate_id);
