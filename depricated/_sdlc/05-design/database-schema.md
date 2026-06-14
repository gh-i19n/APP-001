# Database Schema — Event Orchestrator Platform

_PostgreSQL 16 DDL. All tables tenant-scoped. All timestamps with timezone._

---

## Schema: `eventorch`

```sql
CREATE SCHEMA IF NOT EXISTS eventorch;
SET search_path TO eventorch;

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";     -- For temporal overlap exclusion
CREATE EXTENSION IF NOT EXISTS "pgcrypto";       -- For password hashing

-- ============================================================================
-- ORGANIZATIONS & USERS
-- ============================================================================

CREATE TABLE organizations (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name          VARCHAR(255) NOT NULL,
    slug          VARCHAR(100) NOT NULL UNIQUE,
    plan          VARCHAR(20) NOT NULL DEFAULT 'STARTER'
                  CHECK (plan IN ('STARTER','PROFESSIONAL','BUSINESS','ENTERPRISE')),
    settings      JSONB NOT NULL DEFAULT '{}',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email             VARCHAR(320) NOT NULL UNIQUE,
    password_hash     VARCHAR(255) NOT NULL,
    first_name        VARCHAR(100) NOT NULL,
    last_name         VARCHAR(100) NOT NULL,
    avatar_url        TEXT,
    role              VARCHAR(20) NOT NULL DEFAULT 'ORG_MEMBER'
                      CHECK (role IN ('ORG_ADMIN','ORG_MEMBER')),
    refresh_token_hash VARCHAR(255),
    last_login_at     TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_org ON users(organization_id);

-- ============================================================================
-- EVENTS
-- ============================================================================

CREATE TABLE events (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name                    VARCHAR(255) NOT NULL,
    description             TEXT,
    event_type              VARCHAR(30) NOT NULL DEFAULT 'CORPORATE_EVENT'
                            CHECK (event_type IN (
                              'CORPORATE_EVENT','WEDDING','CONFERENCE','FESTIVAL',
                              'TRAINING_BOOTCAMP','PRODUCT_LAUNCH','INTERNAL_OPS','OTHER'
                            )),
    status                  VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
                            CHECK (status IN (
                              'DRAFT','PLANNING','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED'
                            )),
    block_propagation       VARCHAR(10) NOT NULL DEFAULT 'SOFT'
                            CHECK (block_propagation IN ('SOFT','HARD')),
    venue_name              VARCHAR(255),
    venue_address           TEXT,
    timezone                VARCHAR(50) NOT NULL DEFAULT 'UTC',
    start_date              DATE,
    end_date                DATE,
    critical_path_duration  BIGINT,        -- microseconds, cached
    total_tasks             INT NOT NULL DEFAULT 0,
    completed_tasks         INT NOT NULL DEFAULT 0,
    blocked_tasks           INT NOT NULL DEFAULT 0,
    created_by              UUID NOT NULL REFERENCES users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE INDEX idx_events_org ON events(organization_id);
CREATE INDEX idx_events_status ON events(organization_id, status);
CREATE INDEX idx_events_dates ON events(organization_id, start_date, end_date);

-- ============================================================================
-- SCHEDULES (extracted from Task)
-- ============================================================================

CREATE TABLE schedules (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id             UUID NOT NULL UNIQUE,       -- 1:1 with task in MVP
    estimated_duration  BIGINT,                     -- microseconds
    actual_duration     BIGINT,                     -- microseconds, set on completion
    scheduled_start     TIMESTAMPTZ,
    scheduled_end       TIMESTAMPTZ,
    deadline            TIMESTAMPTZ,
    recurrence_rule     VARCHAR(255),               -- RFC 5545 RRULE (post-MVP)
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_sched_range CHECK (scheduled_end IS NULL OR scheduled_start IS NULL
                                       OR scheduled_end > scheduled_start),
    CONSTRAINT chk_deadline CHECK (deadline IS NULL OR scheduled_start IS NULL
                                    OR deadline > scheduled_start),
    CONSTRAINT chk_est_duration CHECK (estimated_duration IS NULL
                                        OR estimated_duration > 0)
);

-- ============================================================================
-- TASKS
-- ============================================================================

CREATE TABLE tasks (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name            VARCHAR(500) NOT NULL,
    description     TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN (
                      'PENDING','READY','IN_PROGRESS','COMPLETED','BLOCKED','CANCELLED'
                    )),
    priority        VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                    CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    schedule_id     UUID REFERENCES schedules(id) ON DELETE SET NULL,
    actual_start    TIMESTAMPTZ,
    actual_end      TIMESTAMPTZ,
    notes           TEXT,
    at_risk         BOOLEAN NOT NULL DEFAULT FALSE,   -- Soft status overlay
    block_reason    TEXT,                              -- Set when BLOCKED
    position_x      DOUBLE PRECISION,
    position_y      DOUBLE PRECISION,
    created_by      UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_actual_range CHECK (actual_end IS NULL OR actual_start IS NULL
                                        OR actual_end >= actual_start)
);

CREATE INDEX idx_tasks_event ON tasks(event_id);
CREATE INDEX idx_tasks_status ON tasks(event_id, status);
CREATE INDEX idx_tasks_assignee ON tasks(event_id, created_by);

-- FK: schedules.task_id → tasks.id (deferred for circular dependency at insert time)
ALTER TABLE schedules
    ADD CONSTRAINT fk_schedules_task
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    DEFERRABLE INITIALLY DEFERRED;

-- ============================================================================
-- DEPENDENCIES (DAG edges)
-- ============================================================================

CREATE TABLE dependencies (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    predecessor_id  UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    successor_id    UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    dependency_type VARCHAR(20) NOT NULL DEFAULT 'FINISH_TO_START'
                    CHECK (dependency_type IN (
                      'FINISH_TO_START','START_TO_START'
                    )),
    lag_duration    BIGINT,               -- microseconds (delay after condition met)
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by      UUID NOT NULL REFERENCES users(id),

    CONSTRAINT uq_edge UNIQUE (predecessor_id, successor_id),
    CONSTRAINT chk_no_self_loop CHECK (predecessor_id != successor_id)
);

CREATE INDEX idx_dep_predecessor ON dependencies(predecessor_id);
CREATE INDEX idx_dep_successor ON dependencies(successor_id);
CREATE INDEX idx_dep_event ON dependencies(event_id);

-- ============================================================================
-- RESOURCE TYPES
-- ============================================================================

CREATE TABLE resource_types (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name              VARCHAR(100) NOT NULL,
    attribute_schema  JSONB NOT NULL DEFAULT '{}',
    icon              VARCHAR(50),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_restype_name UNIQUE (organization_id, name)
);

-- ============================================================================
-- RESOURCES (org-level, shared across events)
-- ============================================================================

CREATE TABLE resources (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name              VARCHAR(255) NOT NULL,
    resource_type_id  UUID NOT NULL REFERENCES resource_types(id) ON DELETE RESTRICT,
    status            VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
                      CHECK (status IN ('AVAILABLE','RESERVED','IN_USE','UNAVAILABLE')),
    capacity          INT,
    attributes        JSONB NOT NULL DEFAULT '{}',
    notes             TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_resources_org ON resources(organization_id);
CREATE INDEX idx_resources_type ON resources(resource_type_id);
CREATE INDEX idx_resources_attrs ON resources USING GIN (attributes jsonb_path_ops);

-- ============================================================================
-- EVENT RESOURCES (join: org resource linked to an event)
-- ============================================================================

CREATE TABLE event_resources (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id      UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    resource_id   UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    added_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    added_by      UUID NOT NULL REFERENCES users(id),

    CONSTRAINT uq_event_resource UNIQUE (event_id, resource_id)
);

CREATE INDEX idx_er_event ON event_resources(event_id);

-- ============================================================================
-- RESOURCE ASSIGNMENTS (resource ↔ task with time range)
-- ============================================================================

CREATE TABLE resource_assignments (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id       UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    resource_id   UUID NOT NULL REFERENCES resources(id) ON DELETE RESTRICT,
    start_time    TIMESTAMPTZ NOT NULL,
    end_time      TIMESTAMPTZ NOT NULL,
    quantity      INT DEFAULT 1,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_time_range CHECK (end_time > start_time),
    CONSTRAINT chk_quantity CHECK (quantity > 0)
);

CREATE INDEX idx_ra_task ON resource_assignments(task_id);
CREATE INDEX idx_ra_resource ON resource_assignments(resource_id);

-- GiST index for temporal overlap conflict detection
CREATE INDEX idx_ra_time_overlap ON resource_assignments
    USING GIST (resource_id, tstzrange(start_time, end_time));

-- Exclusion constraint: no overlapping assignments for same resource
-- (Warning only in application — not enforced as hard constraint in MVP)
-- ALTER TABLE resource_assignments
--     ADD CONSTRAINT excl_resource_overlap
--     EXCLUDE USING GIST (resource_id WITH =, tstzrange(start_time, end_time) WITH &&);

-- ============================================================================
-- ACTORS (user membership in an event with a role)
-- ============================================================================

CREATE TABLE actors (
    id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id              UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role                  VARCHAR(10) NOT NULL DEFAULT 'EDITOR'
                          CHECK (role IN ('OWNER','EDITOR','VIEWER')),
    availability_status   VARCHAR(15) NOT NULL DEFAULT 'AVAILABLE'
                          CHECK (availability_status IN ('AVAILABLE','BUSY','UNAVAILABLE')),
    joined_at             TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_event_user UNIQUE (event_id, user_id)
);

CREATE INDEX idx_actors_event ON actors(event_id);
CREATE INDEX idx_actors_user ON actors(user_id);

-- ============================================================================
-- TASK ASSIGNMENTS (actor assigned to a task)
-- ============================================================================

CREATE TABLE task_assignments (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id       UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    actor_id      UUID NOT NULL REFERENCES actors(id) ON DELETE CASCADE,
    assigned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_by   UUID NOT NULL REFERENCES users(id),

    CONSTRAINT uq_task_actor UNIQUE (task_id, actor_id)
);

CREATE INDEX idx_ta_task ON task_assignments(task_id);
CREATE INDEX idx_ta_actor ON task_assignments(actor_id);

-- ============================================================================
-- AUDIT RECORDS (append-only, immutable)
-- ============================================================================

CREATE TABLE audit_records (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    actor_id          UUID NOT NULL REFERENCES users(id),
    action            VARCHAR(50) NOT NULL,
    entity_type       VARCHAR(50) NOT NULL,
    entity_id         UUID NOT NULL,
    changes           JSONB NOT NULL,         -- { before: {...}, after: {...} }
    metadata          JSONB,                  -- Optional context (e.g., block reason)
    occurred_at       TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_audit_event ON audit_records(event_id, occurred_at DESC);
CREATE INDEX idx_audit_org ON audit_records(organization_id, occurred_at DESC);
CREATE INDEX idx_audit_entity ON audit_records(entity_type, entity_id);

-- Enforce append-only (no UPDATE/DELETE permissions for application user)
-- This is enforced at the application and database permission level:
-- REVOKE UPDATE, DELETE ON audit_records FROM app_user;

-- ============================================================================
-- NOTIFICATIONS
-- ============================================================================

CREATE TABLE notifications (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    type              VARCHAR(30) NOT NULL
                      CHECK (type IN (
                        'TASK_ASSIGNED','TASK_READY','TASK_BLOCKED',
                        'TASK_OVERDUE','DEADLINE_APPROACHING',
                        'EVENT_STATUS_CHANGED','ACTOR_ADDED'
                      )),
    title             VARCHAR(255) NOT NULL,
    body              TEXT NOT NULL,
    is_read           BOOLEAN NOT NULL DEFAULT FALSE,
    channel           VARCHAR(10) NOT NULL DEFAULT 'IN_APP'
                      CHECK (channel IN ('IN_APP','EMAIL')),
    entity_type       VARCHAR(50),
    entity_id         UUID,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at           TIMESTAMPTZ
);

CREATE INDEX idx_notif_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notif_unread ON notifications(user_id, is_read)
    WHERE is_read = FALSE;

-- ============================================================================
-- NOTIFICATION PREFERENCES
-- ============================================================================

CREATE TABLE notification_preferences (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type   VARCHAR(30) NOT NULL,
    in_app_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
    email_enabled       BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT uq_user_notif_type UNIQUE (user_id, notification_type)
);

-- ============================================================================
-- REFRESH TOKENS
-- ============================================================================

CREATE TABLE refresh_tokens (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash    VARCHAR(255) NOT NULL,
    expires_at    TIMESTAMPTZ NOT NULL,
    revoked       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rt_user ON refresh_tokens(user_id);
CREATE INDEX idx_rt_hash ON refresh_tokens(token_hash);

-- ============================================================================
-- ROW-LEVEL SECURITY (Defense-in-Depth)
-- ============================================================================

-- Enable RLS on all tenant-scoped tables
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE actors ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_resources ENABLE ROW LEVEL SECURITY;

-- Helper function to get current tenant ID from session
CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(current_setting('app.tenant_id', TRUE), '')::UUID;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- RLS Policy for events
CREATE POLICY tenant_isolation_events ON events
    FOR ALL
    USING (organization_id = current_tenant_id())
    WITH CHECK (organization_id = current_tenant_id());

CREATE POLICY tenant_isolation_tasks ON tasks
    FOR ALL
    USING (event_id IN (SELECT id FROM events WHERE organization_id = current_tenant_id()));

CREATE POLICY tenant_isolation_dependencies ON dependencies
    FOR ALL
    USING (event_id IN (SELECT id FROM events WHERE organization_id = current_tenant_id()));

CREATE POLICY tenant_isolation_resources ON resources
    FOR ALL
    USING (organization_id = current_tenant_id())
    WITH CHECK (organization_id = current_tenant_id());

CREATE POLICY tenant_isolation_resource_assignments ON resource_assignments
    FOR ALL
    USING (resource_id IN (
        SELECT id FROM resources WHERE organization_id = current_tenant_id()
    ));

CREATE POLICY tenant_isolation_actors ON actors
    FOR ALL
    USING (event_id IN (SELECT id FROM events WHERE organization_id = current_tenant_id()));

CREATE POLICY tenant_isolation_audit ON audit_records
    FOR SELECT
    USING (organization_id = current_tenant_id());

CREATE POLICY tenant_isolation_notifications ON notifications
    FOR ALL
    USING (organization_id = current_tenant_id());

CREATE POLICY tenant_isolation_event_resources ON event_resources
    FOR ALL
    USING (event_id IN (SELECT id FROM events WHERE organization_id = current_tenant_id()));

-- ============================================================================
-- MIGRATION LOG
-- ============================================================================

CREATE TABLE schema_migrations (
    version     VARCHAR(50) PRIMARY KEY,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    description TEXT
);

INSERT INTO schema_migrations (version, description)
VALUES ('V1__initial_schema', 'Initial schema: organizations, users, events, tasks, schedules, dependencies, resources, actors, assignments, audit, notifications');
```

## Key Design Decisions

| Decision | Rationale |
|---|---|
| **`organization_id` denormalized** on `audit_records` and `notifications` | Enables tenant-scoped queries without joining through events. Acceptable denormalization for query performance. |
| **GiST index for temporal overlap** | `tstzrange` with `&&` operator enables efficient resource conflict detection across events. |
| **RLS as defense-in-depth** | Application enforces tenant scoping via repository layer. RLS is the safety net. |
| **Deferred FK for schedule→task** | Circular reference: task has schedule_id, schedule has task_id. Deferred constraint allows inserting both in a transaction. |
| **`at_risk` as boolean on tasks** | Soft status overlay. Not a state — an informational flag. Indexed for dashboard queries. |
| **JSONB for resource attributes** | Variable schema per resource type. GIN-indexed for queries like "find all venues with capacity > 100". |
| **No hard exclusion on resource overlap** | Conflict detection warns but does not block. Exclusion constraint is commented out — enable post-MVP if needed. |
