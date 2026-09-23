CREATE TABLE eventorch.service_dependencies (
    id UUID PRIMARY KEY,
    coordination_plan_id UUID NOT NULL
        REFERENCES eventorch.coordination_plans(id) ON DELETE CASCADE,
    event_id UUID NOT NULL
        REFERENCES eventorch.events(id) ON DELETE CASCADE,
    predecessor_service_id UUID NOT NULL
        REFERENCES eventorch.service_engagements(id) ON DELETE CASCADE,
    successor_service_id UUID NOT NULL
        REFERENCES eventorch.service_engagements(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    reason TEXT,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_service_dependency_distinct
        CHECK (predecessor_service_id <> successor_service_id),
    CONSTRAINT uq_service_dependency_edge
        UNIQUE (coordination_plan_id, predecessor_service_id, successor_service_id)
);

CREATE INDEX idx_service_dependencies_plan
    ON eventorch.service_dependencies(coordination_plan_id, status);

CREATE INDEX idx_service_dependencies_event
    ON eventorch.service_dependencies(event_id, predecessor_service_id, successor_service_id);
