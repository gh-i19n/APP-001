-- ============================================================================
-- V11__planned_services.sql
-- PlannedService / PlannedDependency aggregates for the planning context.
-- + Event planner_approved_at and planning_budget_override_acknowledged columns.
-- ============================================================================

CREATE TABLE IF NOT EXISTS eventorch.planned_services (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id          UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    code              VARCHAR(20) NOT NULL,
    name              VARCHAR(255) NOT NULL,
    timing            VARCHAR(20) NOT NULL DEFAULT 'EVENT_DAY'
                      CHECK (timing IN ('PRE_EVENT','HYBRID','EVENT_DAY','POST_EVENT')),
    budget_planned    DECIMAL(12,2),
    schedule_start    DATE,
    schedule_end      DATE,
    notes             TEXT,
    created_by        UUID NOT NULL REFERENCES eventorch.users(id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_planned_service_code UNIQUE (event_id, code)
);

CREATE INDEX IF NOT EXISTS idx_planned_services_event ON eventorch.planned_services(event_id);
CREATE INDEX IF NOT EXISTS idx_planned_services_org  ON eventorch.planned_services(organization_id);
CREATE INDEX IF NOT EXISTS idx_planned_services_timing ON eventorch.planned_services(event_id, timing);

CREATE TABLE IF NOT EXISTS eventorch.planned_dependencies (
    id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id                 UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id                        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    upstream_planned_service_id     UUID NOT NULL REFERENCES eventorch.planned_services(id) ON DELETE CASCADE,
    downstream_planned_service_id   UUID NOT NULL REFERENCES eventorch.planned_services(id) ON DELETE CASCADE,
    dependency_type                 VARCHAR(2) NOT NULL DEFAULT 'FS'
                                    CHECK (dependency_type IN ('FS','SS','FF','SF')),
    is_blocking                     BOOLEAN NOT NULL DEFAULT TRUE,
    lag_days                        INT NOT NULL DEFAULT 0,
    reason                          TEXT,
    created_by                      UUID NOT NULL REFERENCES eventorch.users(id),
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_planned_dependency_edge UNIQUE (upstream_planned_service_id, downstream_planned_service_id),
    CONSTRAINT chk_planned_no_self_loop CHECK (upstream_planned_service_id != downstream_planned_service_id)
);

CREATE INDEX IF NOT EXISTS idx_planned_dep_upstream   ON eventorch.planned_dependencies(upstream_planned_service_id);
CREATE INDEX IF NOT EXISTS idx_planned_dep_downstream ON eventorch.planned_dependencies(downstream_planned_service_id);
CREATE INDEX IF NOT EXISTS idx_planned_dep_event      ON eventorch.planned_dependencies(event_id);

ALTER TABLE eventorch.events
    ADD COLUMN IF NOT EXISTS planner_approved_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS planning_budget_override_acknowledged BOOLEAN NOT NULL DEFAULT FALSE;
