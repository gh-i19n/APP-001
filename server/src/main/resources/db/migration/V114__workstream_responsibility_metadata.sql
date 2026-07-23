-- Internal responsibilities share the lifecycle-wide work item aggregate but
-- retain their generation provenance and suggested role before assignment.
ALTER TABLE eventorch.work_items
    ADD COLUMN IF NOT EXISTS source_type VARCHAR(30);

ALTER TABLE eventorch.work_items
    ADD COLUMN IF NOT EXISTS suggested_owner_role VARCHAR(100);
