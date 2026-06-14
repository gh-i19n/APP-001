ALTER TABLE eventorch.service_requirements
    ADD COLUMN workspace_brief_json TEXT;

ALTER TABLE eventorch.work_items
    ADD COLUMN parent_context_type VARCHAR(40),
    ADD COLUMN parent_context_id UUID;

CREATE INDEX idx_work_items_parent_context
    ON eventorch.work_items (
        organization_id,
        event_id,
        parent_context_type,
        parent_context_id
    );

