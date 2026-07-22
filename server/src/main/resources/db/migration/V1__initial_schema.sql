-- ============================================================================
-- V1__initial_schema.sql
-- Event Orchestrator Platform — Initial Database Schema
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS eventorch;

-- ============================================================================
-- ORGANIZATIONS & USERS
-- ============================================================================

CREATE TABLE eventorch.organizations (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(255) NOT NULL,
    slug          VARCHAR(100) NOT NULL UNIQUE,
    plan          VARCHAR(20) NOT NULL DEFAULT 'STARTER'
                  CHECK (plan IN ('STARTER','PROFESSIONAL','BUSINESS','ENTERPRISE')),
    settings      JSONB NOT NULL DEFAULT '{}',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE eventorch.users (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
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

CREATE INDEX idx_users_org ON eventorch.users(organization_id);

-- ============================================================================
-- EVENTS
-- ============================================================================

CREATE TABLE eventorch.events (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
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
    critical_path_duration  BIGINT,
    total_tasks             INT NOT NULL DEFAULT 0,
    completed_tasks         INT NOT NULL DEFAULT 0,
    blocked_tasks           INT NOT NULL DEFAULT 0,
    created_by              UUID NOT NULL REFERENCES eventorch.users(id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE INDEX idx_events_org ON eventorch.events(organization_id);
CREATE INDEX idx_events_status ON eventorch.events(organization_id, status);

-- ============================================================================
-- SCHEDULES
-- ============================================================================

CREATE TABLE eventorch.schedules (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id             UUID NOT NULL UNIQUE,
    estimated_duration  BIGINT,
    actual_duration     BIGINT,
    scheduled_start     TIMESTAMPTZ,
    scheduled_end       TIMESTAMPTZ,
    deadline            TIMESTAMPTZ,
    recurrence_rule     VARCHAR(255),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_sched_range CHECK (scheduled_end IS NULL OR scheduled_start IS NULL
                                       OR scheduled_end > scheduled_start),
    CONSTRAINT chk_deadline CHECK (deadline IS NULL OR scheduled_start IS NULL
                                    OR deadline > scheduled_start),
    CONSTRAINT chk_est_duration CHECK (estimated_duration IS NULL OR estimated_duration > 0)
);

-- ============================================================================
-- TASKS
-- ============================================================================

CREATE TABLE eventorch.tasks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    name            VARCHAR(500) NOT NULL,
    description     TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN (
                      'PENDING','READY','IN_PROGRESS','COMPLETED','BLOCKED','CANCELLED'
                    )),
    priority        VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                    CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    schedule_id     UUID REFERENCES eventorch.schedules(id) ON DELETE SET NULL,
    actual_start    TIMESTAMPTZ,
    actual_end      TIMESTAMPTZ,
    notes           TEXT,
    at_risk         BOOLEAN NOT NULL DEFAULT FALSE,
    block_reason    TEXT,
    position_x      DOUBLE PRECISION,
    position_y      DOUBLE PRECISION,
    created_by      UUID NOT NULL REFERENCES eventorch.users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_actual_range CHECK (actual_end IS NULL OR actual_start IS NULL
                                        OR actual_end >= actual_start)
);

CREATE INDEX idx_tasks_event ON eventorch.tasks(event_id);
CREATE INDEX idx_tasks_status ON eventorch.tasks(event_id, status);

ALTER TABLE eventorch.schedules
    ADD CONSTRAINT fk_schedules_task
    FOREIGN KEY (task_id) REFERENCES eventorch.tasks(id) ON DELETE CASCADE
    DEFERRABLE INITIALLY DEFERRED;

-- ============================================================================
-- DEPENDENCIES (DAG edges)
-- ============================================================================

CREATE TABLE eventorch.dependencies (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    predecessor_id  UUID NOT NULL REFERENCES eventorch.tasks(id) ON DELETE CASCADE,
    successor_id    UUID NOT NULL REFERENCES eventorch.tasks(id) ON DELETE CASCADE,
    dependency_type VARCHAR(20) NOT NULL DEFAULT 'FINISH_TO_START'
                    CHECK (dependency_type IN ('FINISH_TO_START','START_TO_START')),
    lag_duration    BIGINT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by      UUID NOT NULL REFERENCES eventorch.users(id),

    CONSTRAINT uq_edge UNIQUE (predecessor_id, successor_id),
    CONSTRAINT chk_no_self_loop CHECK (predecessor_id != successor_id)
);

CREATE INDEX idx_dep_predecessor ON eventorch.dependencies(predecessor_id);
CREATE INDEX idx_dep_successor ON eventorch.dependencies(successor_id);

-- ============================================================================
-- RESOURCE TYPES
-- ============================================================================

CREATE TABLE eventorch.resource_types (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    name              VARCHAR(100) NOT NULL,
    attribute_schema  JSONB NOT NULL DEFAULT '{}',
    icon              VARCHAR(50),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_restype_name UNIQUE (organization_id, name)
);

-- ============================================================================
-- RESOURCES (org-level)
-- ============================================================================

CREATE TABLE eventorch.resources (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    name              VARCHAR(255) NOT NULL,
    resource_type_id  UUID NOT NULL REFERENCES eventorch.resource_types(id) ON DELETE RESTRICT,
    status            VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
                      CHECK (status IN ('AVAILABLE','RESERVED','IN_USE','UNAVAILABLE')),
    capacity          INT,
    attributes        JSONB NOT NULL DEFAULT '{}',
    notes             TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_resources_org ON eventorch.resources(organization_id);

-- ============================================================================
-- EVENT RESOURCES
-- ============================================================================

CREATE TABLE eventorch.event_resources (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id      UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    resource_id   UUID NOT NULL REFERENCES eventorch.resources(id) ON DELETE CASCADE,
    added_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    added_by      UUID NOT NULL REFERENCES eventorch.users(id),

    CONSTRAINT uq_event_resource UNIQUE (event_id, resource_id)
);

-- ============================================================================
-- RESOURCE ASSIGNMENTS
-- ============================================================================

CREATE TABLE eventorch.resource_assignments (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id       UUID NOT NULL REFERENCES eventorch.tasks(id) ON DELETE CASCADE,
    resource_id   UUID NOT NULL REFERENCES eventorch.resources(id) ON DELETE RESTRICT,
    start_time    TIMESTAMPTZ NOT NULL,
    end_time      TIMESTAMPTZ NOT NULL,
    quantity      INT DEFAULT 1,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_time_range CHECK (end_time > start_time),
    CONSTRAINT chk_quantity CHECK (quantity > 0)
);

CREATE INDEX idx_ra_task ON eventorch.resource_assignments(task_id);
CREATE INDEX idx_ra_resource ON eventorch.resource_assignments(resource_id);

-- ============================================================================
-- ACTORS
-- ============================================================================

CREATE TABLE eventorch.actors (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id              UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    user_id               UUID NOT NULL REFERENCES eventorch.users(id) ON DELETE CASCADE,
    role                  VARCHAR(10) NOT NULL DEFAULT 'EDITOR'
                          CHECK (role IN ('OWNER','EDITOR','VIEWER')),
    availability_status   VARCHAR(15) NOT NULL DEFAULT 'AVAILABLE'
                          CHECK (availability_status IN ('AVAILABLE','BUSY','UNAVAILABLE')),
    joined_at             TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_event_user UNIQUE (event_id, user_id)
);

CREATE INDEX idx_actors_event ON eventorch.actors(event_id);

-- ============================================================================
-- TASK ASSIGNMENTS
-- ============================================================================

CREATE TABLE eventorch.task_assignments (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id       UUID NOT NULL REFERENCES eventorch.tasks(id) ON DELETE CASCADE,
    actor_id      UUID NOT NULL REFERENCES eventorch.actors(id) ON DELETE CASCADE,
    assigned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_by   UUID NOT NULL REFERENCES eventorch.users(id),

    CONSTRAINT uq_task_actor UNIQUE (task_id, actor_id)
);

-- ============================================================================
-- AUDIT RECORDS (append-only)
-- ============================================================================

CREATE TABLE eventorch.audit_records (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id          UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    actor_id          UUID NOT NULL REFERENCES eventorch.users(id),
    action            VARCHAR(50) NOT NULL,
    entity_type       VARCHAR(50) NOT NULL,
    entity_id         UUID NOT NULL,
    changes           JSONB NOT NULL,
    metadata          JSONB,
    occurred_at       TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_audit_event ON eventorch.audit_records(event_id, occurred_at DESC);
CREATE INDEX idx_audit_org ON eventorch.audit_records(organization_id, occurred_at DESC);

-- ============================================================================
-- NOTIFICATIONS
-- ============================================================================

CREATE TABLE eventorch.notifications (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    user_id           UUID NOT NULL REFERENCES eventorch.users(id) ON DELETE CASCADE,
    event_id          UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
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

CREATE INDEX idx_notif_user ON eventorch.notifications(user_id, created_at DESC);

-- ============================================================================
-- NOTIFICATION PREFERENCES
-- ============================================================================

CREATE TABLE eventorch.notification_preferences (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES eventorch.users(id) ON DELETE CASCADE,
    notification_type   VARCHAR(30) NOT NULL,
    in_app_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
    email_enabled       BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT uq_user_notif_type UNIQUE (user_id, notification_type)
);

-- ============================================================================
-- REFRESH TOKENS
-- ============================================================================

CREATE TABLE eventorch.refresh_tokens (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES eventorch.users(id) ON DELETE CASCADE,
    token_hash    VARCHAR(255) NOT NULL,
    expires_at    TIMESTAMPTZ NOT NULL,
    revoked       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rt_hash ON eventorch.refresh_tokens(token_hash);
