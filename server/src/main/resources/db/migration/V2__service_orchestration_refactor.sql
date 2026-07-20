-- ============================================================================
-- V2__service_orchestration_refactor.sql
-- Refactor: Tasks → Services, EventStatus → Lifecycle stages, ServiceStatus,
--   ServiceTiming, renamed counters.
-- ============================================================================

-- --------------------------------------------------------------------------
-- 1. EVENT STATUS: DRAFT/PLANNING/CONFIRMED/IN_PROGRESS/COMPLETED/CANCELLED
--    → PLANNING/COORDINATION/EXECUTION/COMPLETED/CANCELLED
-- --------------------------------------------------------------------------

ALTER TABLE eventorch.events
DROP CONSTRAINT IF EXISTS events_status_check;

ALTER TABLE eventorch.events
ADD CONSTRAINT events_status_check CHECK (
    status IN (
        'PLANNING',
        'COORDINATION',
        'EXECUTION',
        'COMPLETED',
        'CANCELLED'
    )
);

-- Migrate existing data safely:
--   DRAFT          → PLANNING
--   PLANNING       → PLANNING  (no change)
--   CONFIRMED      → COORDINATION
--   IN_PROGRESS    → EXECUTION
--   COMPLETED      → COMPLETED (no change)
--   CANCELLED      → CANCELLED (no change)
UPDATE eventorch.events
SET
    status = 'PLANNING'
WHERE
    status = 'DRAFT';

UPDATE eventorch.events
SET
    status = 'COORDINATION'
WHERE
    status = 'CONFIRMED';

UPDATE eventorch.events
SET
    status = 'EXECUTION'
WHERE
    status = 'IN_PROGRESS';

-- --------------------------------------------------------------------------
-- 2. COUNTER RENAMES: tasks → services
-- --------------------------------------------------------------------------

ALTER TABLE eventorch.events
RENAME COLUMN total_tasks TO total_services;

ALTER TABLE eventorch.events
RENAME COLUMN completed_tasks TO completed_services;

ALTER TABLE eventorch.events
RENAME COLUMN blocked_tasks TO blocked_services;

-- --------------------------------------------------------------------------
-- 3. TASK STATUS: PENDING/READY/IN_PROGRESS/COMPLETED/BLOCKED/CANCELLED
--    → NOT_ASSIGNED/ASSIGNED/CONFIRMED/IN_PROGRESS/BLOCKED/COMPLETED
-- --------------------------------------------------------------------------

ALTER TABLE eventorch.tasks
DROP CONSTRAINT IF EXISTS tasks_status_check;

ALTER TABLE eventorch.tasks
ADD CONSTRAINT tasks_status_check CHECK (
    status IN (
        'NOT_ASSIGNED',
        'ASSIGNED',
        'CONFIRMED',
        'IN_PROGRESS',
        'BLOCKED',
        'COMPLETED'
    )
);

-- Migrate existing data:
--   PENDING     → NOT_ASSIGNED
--   READY       → ASSIGNED
--   IN_PROGRESS → IN_PROGRESS (no change)
--   COMPLETED   → COMPLETED   (no change)
--   BLOCKED     → BLOCKED     (no change)
--   CANCELLED   → NOT_ASSIGNED (CANCELLED removed; map to closest)
UPDATE eventorch.tasks
SET
    status = 'NOT_ASSIGNED'
WHERE
    status = 'PENDING';

UPDATE eventorch.tasks
SET
    status = 'ASSIGNED'
WHERE
    status = 'READY';

UPDATE eventorch.tasks
SET
    status = 'NOT_ASSIGNED'
WHERE
    status = 'CANCELLED';

-- --------------------------------------------------------------------------
-- 4. SERVICE TIMING: new column on tasks (→ services)
-- --------------------------------------------------------------------------

ALTER TABLE eventorch.tasks
ADD COLUMN timing VARCHAR(20) NOT NULL DEFAULT 'EVENT_DAY';

ALTER TABLE eventorch.tasks
ADD CONSTRAINT tasks_timing_check CHECK (
    timing IN (
        'PRE_EVENT',
        'EVENT_DAY',
        'HYBRID',
        'POST_EVENT'
    )
);

-- --------------------------------------------------------------------------
-- 5. NOTIFICATION TYPES: TASK_* → SERVICE_*
-- --------------------------------------------------------------------------

ALTER TABLE eventorch.notifications
DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE eventorch.notifications
ADD CONSTRAINT notifications_type_check CHECK (
    type IN (
        'SERVICE_ASSIGNED',
        'SERVICE_READY',
        'SERVICE_BLOCKED',
        'SERVICE_OVERDUE',
        'DEADLINE_APPROACHING',
        'EVENT_STATUS_CHANGED',
        'ACTOR_ADDED'
    )
);

-- Migrate existing notification type values
UPDATE eventorch.notifications
SET
    type = 'SERVICE_ASSIGNED'
WHERE
    type = 'TASK_ASSIGNED';

UPDATE eventorch.notifications
SET
    type = 'SERVICE_READY'
WHERE
    type = 'TASK_READY';

UPDATE eventorch.notifications
SET
    type = 'SERVICE_BLOCKED'
WHERE
    type = 'TASK_BLOCKED';

UPDATE eventorch.notifications
SET
    type = 'SERVICE_OVERDUE'
WHERE
    type = 'TASK_OVERDUE';