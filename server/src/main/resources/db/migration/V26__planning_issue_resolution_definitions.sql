-- Typed resolution contracts for PlanningIssue.
-- PlanningIssue remains the open-item aggregate; these tables persist the
-- backend-generated answer contract and immutable submission attempts.

ALTER TABLE eventorch.corporate_event_plans
    ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE eventorch.resolution_definition (
    id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id                   UUID NOT NULL,
    plan_id                    UUID,
    planning_issue_id           UUID NOT NULL REFERENCES eventorch.planning_issue(id) ON DELETE CASCADE,
    code                       VARCHAR(80) NOT NULL,
    intent                     VARCHAR(80) NOT NULL,
    resolution_type            VARCHAR(50) NOT NULL,
    value_type                 VARCHAR(50) NOT NULL,
    component                  VARCHAR(50) NOT NULL,
    title                      VARCHAR(255) NOT NULL,
    description                TEXT,
    question                   TEXT NOT NULL,
    help_text                  TEXT,
    required                   BOOLEAN NOT NULL DEFAULT TRUE,
    multiple                   BOOLEAN NOT NULL DEFAULT FALSE,
    options_json               TEXT,
    option_source_json          TEXT,
    constraints_json           TEXT,
    form_schema_json            TEXT NOT NULL,
    actions_json                TEXT NOT NULL,
    target_aggregate           VARCHAR(50) NOT NULL,
    target_entity_id            VARCHAR(255),
    semantic_target             VARCHAR(80) NOT NULL,
    command_type               VARCHAR(80) NOT NULL,
    confidence                 DECIMAL(5,4) NOT NULL DEFAULT 1.0000,
    inference_source            VARCHAR(40) NOT NULL,
    planner_review_required     BOOLEAN NOT NULL DEFAULT FALSE,
    lifecycle_status            VARCHAR(40) NOT NULL DEFAULT 'READY',
    definition_version          INTEGER NOT NULL DEFAULT 1,
    created_by                 VARCHAR(255),
    resolved_by                VARCHAR(255),
    resolved_at                TIMESTAMPTZ,
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_resolution_definition_issue_version UNIQUE (planning_issue_id, definition_version)
);

CREATE INDEX idx_resolution_definition_event ON eventorch.resolution_definition(event_id, lifecycle_status);
CREATE INDEX idx_resolution_definition_plan ON eventorch.resolution_definition(plan_id, lifecycle_status);
CREATE INDEX idx_resolution_definition_issue ON eventorch.resolution_definition(planning_issue_id);
CREATE INDEX idx_resolution_definition_code ON eventorch.resolution_definition(code);

CREATE TABLE eventorch.resolution_submission (
    id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resolution_definition_id    UUID NOT NULL REFERENCES eventorch.resolution_definition(id) ON DELETE CASCADE,
    planning_issue_id           UUID NOT NULL REFERENCES eventorch.planning_issue(id) ON DELETE CASCADE,
    event_id                   UUID NOT NULL,
    plan_id                    UUID,
    selected_action_id          VARCHAR(80) NOT NULL,
    answer_payload_json         TEXT NOT NULL,
    submitted_by               VARCHAR(255) NOT NULL,
    actor_type                 VARCHAR(30) NOT NULL DEFAULT 'PLANNER',
    expected_definition_version INTEGER NOT NULL,
    expected_plan_version       BIGINT,
    idempotency_key             VARCHAR(120) NOT NULL,
    status                     VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_resolution_submission_idempotency UNIQUE (resolution_definition_id, idempotency_key)
);

CREATE INDEX idx_resolution_submission_definition ON eventorch.resolution_submission(resolution_definition_id);
CREATE INDEX idx_resolution_submission_issue ON eventorch.resolution_submission(planning_issue_id);
CREATE INDEX idx_resolution_submission_event ON eventorch.resolution_submission(event_id, created_at DESC);

CREATE TABLE eventorch.resolution_history (
    id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resolution_definition_id    UUID REFERENCES eventorch.resolution_definition(id) ON DELETE CASCADE,
    planning_issue_id           UUID NOT NULL REFERENCES eventorch.planning_issue(id) ON DELETE CASCADE,
    event_id                   UUID NOT NULL,
    transition_type             VARCHAR(60) NOT NULL,
    actor                      VARCHAR(255),
    before_status              VARCHAR(40),
    after_status               VARCHAR(40),
    details_json               TEXT,
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_resolution_history_definition ON eventorch.resolution_history(resolution_definition_id, created_at DESC);
CREATE INDEX idx_resolution_history_issue ON eventorch.resolution_history(planning_issue_id, created_at DESC);
