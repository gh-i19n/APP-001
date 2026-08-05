-- Adds the ADR-020 package schedule/dependency layer.
--
-- Packages remain Coordination-owned records, but schedule_window lets the
-- workspace project them into pre-event, event-day, and post-event timeline
-- views. Package dependencies are package-to-package on purpose: child service
-- engagements, deliverables, and work items explain the operational detail, but
-- the accountable package is the graph node planners can govern robustly.

ALTER TABLE eventorch.delivery_packages
    ADD COLUMN schedule_window VARCHAR(20) NOT NULL DEFAULT 'PRE_EVENT';

CREATE TABLE eventorch.package_dependencies (
    id UUID PRIMARY KEY,
    coordination_plan_id UUID NOT NULL
        REFERENCES eventorch.coordination_plans(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    predecessor_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    successor_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    dependency_type VARCHAR(2) NOT NULL,
    lag_days INTEGER NOT NULL DEFAULT 0,
    blocking BOOLEAN NOT NULL DEFAULT TRUE,
    criticality VARCHAR(10) NOT NULL,
    status VARCHAR(20) NOT NULL,
    reason TEXT,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_package_dependency_not_self
        CHECK (predecessor_package_id <> successor_package_id),
    CONSTRAINT uq_package_dependency_edge
        UNIQUE (coordination_plan_id, predecessor_package_id, successor_package_id, dependency_type)
);

CREATE INDEX idx_package_dependencies_plan
    ON eventorch.package_dependencies(coordination_plan_id, status, created_at);

CREATE INDEX idx_package_dependencies_successor
    ON eventorch.package_dependencies(successor_package_id, status);
