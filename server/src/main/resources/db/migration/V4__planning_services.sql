-- ============================================================================
-- V4__planning_services.sql
-- Planning-phase backend: services, deliverables, service dependencies,
-- blueprint review, event optimistic locking, and dead-column cleanup.
-- ============================================================================

-- --------------------------------------------------------------------------
-- 1. DROP DEAD COLUMNS
-- --------------------------------------------------------------------------
ALTER TABLE eventorch.users   DROP COLUMN IF EXISTS refresh_token_hash;
ALTER TABLE eventorch.events  DROP COLUMN IF EXISTS critical_path_duration;

-- --------------------------------------------------------------------------
-- 2. EVENT OPTIMISTIC LOCKING (fix counter race condition)
-- --------------------------------------------------------------------------
ALTER TABLE eventorch.events ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

-- --------------------------------------------------------------------------
-- 3. SERVICES (replaces / supplements tasks for planning context)
-- --------------------------------------------------------------------------
CREATE TABLE eventorch.services (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id          UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    code              VARCHAR(20)  NOT NULL,
    name              VARCHAR(255) NOT NULL,
    timing            VARCHAR(20)  NOT NULL DEFAULT 'EVENT_DAY'
                      CHECK (timing IN ('PRE_EVENT','HYBRID','EVENT_DAY','POST_EVENT')),
    status            VARCHAR(20)  NOT NULL DEFAULT 'NOT_ASSIGNED'
                      CHECK (status IN (
                        'NOT_ASSIGNED','ASSIGNED','CONFIRMED',
                        'IN_PROGRESS','BLOCKED','COMPLETED'
                      )),
    provider_id       UUID REFERENCES eventorch.providers(id) ON DELETE SET NULL,
    provider_name     VARCHAR(255),
    budget_planned    DECIMAL(12,2),
    budget_actual     DECIMAL(12,2) DEFAULT 0,
    schedule_start    DATE,
    schedule_end      DATE,
    notes             TEXT,
    created_by        UUID         NOT NULL REFERENCES eventorch.users(id),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),

    CONSTRAINT uq_service_code UNIQUE (event_id, code)
);

CREATE INDEX idx_services_event    ON eventorch.services(event_id);
CREATE INDEX idx_services_org      ON eventorch.services(organization_id);
CREATE INDEX idx_services_timing   ON eventorch.services(event_id, timing);
CREATE INDEX idx_services_status   ON eventorch.services(event_id, status);
CREATE INDEX idx_services_provider ON eventorch.services(provider_id);

-- --------------------------------------------------------------------------
-- 4. SERVICE DELIVERABLES (child of service)
-- --------------------------------------------------------------------------
CREATE TABLE eventorch.service_deliverables (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id   UUID         NOT NULL REFERENCES eventorch.services(id) ON DELETE CASCADE,
    description  TEXT         NOT NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'NOT_STARTED'
                 CHECK (status IN ('NOT_STARTED','IN_PROGRESS','COMPLETED','BLOCKED')),
    due_date     DATE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_deliverables_service ON eventorch.service_deliverables(service_id);

-- --------------------------------------------------------------------------
-- 5. DEPENDENCIES — refactor to reference services, not tasks
-- --------------------------------------------------------------------------
DROP TABLE IF EXISTS eventorch.dependencies CASCADE;

CREATE TABLE eventorch.dependencies (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id       UUID        NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id              UUID        NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    upstream_service_id   UUID        NOT NULL REFERENCES eventorch.services(id) ON DELETE CASCADE,
    downstream_service_id UUID        NOT NULL REFERENCES eventorch.services(id) ON DELETE CASCADE,
    dependency_type       VARCHAR(2)  NOT NULL DEFAULT 'FS'
                          CHECK (dependency_type IN ('FS','SS','FF','SF')),
    is_blocking           BOOLEAN     NOT NULL DEFAULT TRUE,
    lag_days              INT         NOT NULL DEFAULT 0,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by            UUID        NOT NULL REFERENCES eventorch.users(id),

    CONSTRAINT uq_dependency_edge UNIQUE (upstream_service_id, downstream_service_id),
    CONSTRAINT chk_no_self_loop   CHECK (upstream_service_id != downstream_service_id)
);

CREATE INDEX idx_dep_upstream   ON eventorch.dependencies(upstream_service_id);
CREATE INDEX idx_dep_downstream ON eventorch.dependencies(downstream_service_id);
CREATE INDEX idx_dep_event      ON eventorch.dependencies(event_id);

-- --------------------------------------------------------------------------
-- 6. BLUEPRINT REVIEW ITEMS
-- --------------------------------------------------------------------------
CREATE TABLE eventorch.blueprint_review_items (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id      UUID         NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    label         VARCHAR(255) NOT NULL,
    passed        BOOLEAN      NOT NULL DEFAULT FALSE,
    detail        TEXT         NOT NULL DEFAULT '',
    display_order INT          NOT NULL DEFAULT 0,
    checked_at    TIMESTAMPTZ,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_review_event ON eventorch.blueprint_review_items(event_id);
