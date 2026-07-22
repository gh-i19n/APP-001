ALTER TABLE eventorch.planning_issue_escalations
    ALTER COLUMN issue_id DROP NOT NULL;

ALTER TABLE eventorch.planning_issue_escalations
    ADD COLUMN IF NOT EXISTS missing_field_id UUID REFERENCES eventorch.missing_fields(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS item_type VARCHAR(20) NOT NULL DEFAULT 'ISSUE',
    ADD COLUMN IF NOT EXISTS escalation_schema_json TEXT;
