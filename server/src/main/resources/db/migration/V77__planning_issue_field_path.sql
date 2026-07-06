ALTER TABLE eventorch.planning_issue
    ADD COLUMN IF NOT EXISTS field_path VARCHAR(128);
