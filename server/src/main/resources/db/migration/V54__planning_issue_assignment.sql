ALTER TABLE eventorch.planning_issue
    ADD COLUMN assigned_to UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    ADD COLUMN assigned_by UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    ADD COLUMN assigned_at TIMESTAMPTZ;

CREATE INDEX idx_planning_issue_assigned_to
    ON eventorch.planning_issue(assigned_to)
    WHERE assigned_to IS NOT NULL;
