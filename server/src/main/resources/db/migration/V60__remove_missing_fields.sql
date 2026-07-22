-- Remove all missing-field escalation records
DELETE FROM eventorch.planning_issue_escalations WHERE item_type = 'MISSING_FIELD';

-- Remove all open-item conversions sourced from missing fields
DELETE FROM eventorch.open_item_service_conversions WHERE source_type = 'MISSING_FIELD';

-- Drop the FK constraint that references missing_fields, then the column
ALTER TABLE eventorch.planning_issue_escalations
    DROP CONSTRAINT IF EXISTS planning_issue_escalations_missing_field_id_fkey;

ALTER TABLE eventorch.planning_issue_escalations
    DROP COLUMN IF EXISTS missing_field_id;

-- Drop the missing_fields table
DROP TABLE IF EXISTS eventorch.missing_fields;
