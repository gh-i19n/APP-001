-- Extend planning issues into lifecycle-driven Open Items.
-- Existing rows remain planner-owned internal items until explicitly escalated.

ALTER TABLE eventorch.planning_issue
    ADD COLUMN owner_role VARCHAR(16) NOT NULL DEFAULT 'PLANNER',
    ADD COLUMN client_visible BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN related_entity_type VARCHAR(32),
    ADD COLUMN related_entity_id VARCHAR(255),
    ADD COLUMN next_action TEXT NOT NULL DEFAULT 'Planner review required.',
    ADD COLUMN resolution_outcome VARCHAR(32) NOT NULL DEFAULT 'UNRESOLVED',
    ADD COLUMN client_decision_json TEXT,
    ADD COLUMN client_decided_at TIMESTAMPTZ,
    ADD COLUMN planner_reviewed_at TIMESTAMPTZ;

ALTER TABLE eventorch.planning_issue
    ALTER COLUMN status TYPE VARCHAR(24);

CREATE INDEX idx_planning_issue_client_visible
    ON eventorch.planning_issue(event_id, client_visible, status);
