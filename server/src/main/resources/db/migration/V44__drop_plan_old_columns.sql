ALTER TABLE eventorch.corporate_event_plans
DROP COLUMN IF EXISTS normalized_schema_json;

ALTER TABLE eventorch.corporate_event_plans
DROP COLUMN IF EXISTS generated_plan_json;

ALTER TABLE eventorch.corporate_event_plans
DROP COLUMN IF EXISTS brief_id;