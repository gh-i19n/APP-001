-- Planning issue resolution system
-- Each planning issue is a structured, resolvable question or gap
-- that can be answered and patched into the active plan.

CREATE TABLE eventorch.planning_issue (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id        UUID NOT NULL,
    question        TEXT NOT NULL,
    reason          TEXT,
    severity        VARCHAR(10) NOT NULL DEFAULT 'MEDIUM',
    status          VARCHAR(12) NOT NULL DEFAULT 'OPEN',
    source          VARCHAR(24) NOT NULL DEFAULT 'AI_INFERRED',
    expected_answer_type VARCHAR(32) NOT NULL DEFAULT 'FREE_TEXT_CONFIRMATION',
    answer_schema_json   TEXT,
    affected_objects_json TEXT,
    readiness_weight     INT NOT NULL DEFAULT 5,
    resolution_strategy  VARCHAR(32) NOT NULL DEFAULT 'MANUAL_REVIEW_REQUIRED',
    answer_json          TEXT,
    applied_patches_json TEXT,
    resolved_by          VARCHAR(255),
    resolved_at          TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE eventorch.plan_patch (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id    UUID NOT NULL,
    issue_id    UUID REFERENCES eventorch.planning_issue(id) ON DELETE SET NULL,
    operation   VARCHAR(32) NOT NULL,
    target_type VARCHAR(32) NOT NULL,
    target_id   VARCHAR(255),
    patch_json  TEXT NOT NULL,
    status      VARCHAR(12) NOT NULL DEFAULT 'GENERATED',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    applied_at  TIMESTAMPTZ
);

CREATE INDEX idx_planning_issue_event ON eventorch.planning_issue(event_id, status);
CREATE INDEX idx_plan_patch_event ON eventorch.plan_patch(event_id);
CREATE INDEX idx_plan_patch_issue ON eventorch.plan_patch(issue_id);
