ALTER TABLE eventorch.planning_issue_escalations
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
