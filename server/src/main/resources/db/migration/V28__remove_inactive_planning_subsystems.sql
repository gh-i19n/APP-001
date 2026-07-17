DROP TABLE IF EXISTS eventorch.planned_dependencies;

DROP TABLE IF EXISTS eventorch.planned_services;

DROP INDEX IF EXISTS eventorch.idx_planning_issue_client_visible;

ALTER TABLE eventorch.planning_issue
DROP COLUMN IF EXISTS owner_role,
DROP COLUMN IF EXISTS client_visible,
DROP COLUMN IF EXISTS related_entity_type,
DROP COLUMN IF EXISTS related_entity_id,
DROP COLUMN IF EXISTS next_action,
DROP COLUMN IF EXISTS resolution_outcome,
DROP COLUMN IF EXISTS client_decision_json,
DROP COLUMN IF EXISTS client_decided_at,
DROP COLUMN IF EXISTS planner_reviewed_at;

UPDATE eventorch.planning_issue
SET
    status = CASE status
        WHEN 'ANSWERED' THEN 'ESCALATED'
        WHEN 'CONVERTED_TO_SERVICE' THEN 'RESOLVED'
        ELSE status
    END
WHERE
    status IN (
        'ANSWERED',
        'CONVERTED_TO_SERVICE'
    );