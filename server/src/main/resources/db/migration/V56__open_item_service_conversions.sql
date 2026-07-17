CREATE TABLE eventorch.open_item_service_conversions (
    id UUID PRIMARY KEY,
    plan_id UUID NOT NULL REFERENCES eventorch.corporate_event_plans (id) ON DELETE CASCADE,
    source_type VARCHAR(32) NOT NULL,
    source_id UUID NOT NULL,
    source_question TEXT,
    source_answer TEXT NOT NULL,
    conversion_mode VARCHAR(16) NOT NULL,
    service_requirement_id UUID NOT NULL REFERENCES eventorch.service_requirements (id) ON DELETE CASCADE,
    converted_by UUID NOT NULL REFERENCES eventorch.users (id),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT open_item_service_conversion_source_type_check CHECK (
        source_type IN (
            'PLANNING_ISSUE',
            'MISSING_FIELD'
        )
    ),
    CONSTRAINT open_item_service_conversion_mode_check CHECK (
        conversion_mode IN (
            'NEW_SERVICE',
            'EXISTING_SERVICE'
        )
    ),
    CONSTRAINT uq_open_item_service_conversion_source UNIQUE (
        plan_id,
        source_type,
        source_id
    )
);

CREATE INDEX idx_open_item_service_conversion_target ON eventorch.open_item_service_conversions (service_requirement_id);