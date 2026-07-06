-- Resolution definitions/submissions were replaced before release by the
-- canonical planning_issue.answer_schema_json contract.
DROP TABLE IF EXISTS eventorch.resolution_history;
DROP TABLE IF EXISTS eventorch.resolution_submission;
DROP TABLE IF EXISTS eventorch.resolution_definition;

ALTER TABLE eventorch.corporate_event_plans
    DROP COLUMN IF EXISTS version;
