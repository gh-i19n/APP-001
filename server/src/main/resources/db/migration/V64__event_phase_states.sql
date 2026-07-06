-- Per-phase activation model: replaces the single status transition machine
-- with five independent phase state columns. Each phase can be INACTIVE, ACTIVE,
-- or COMPLETED independently — enabling Planning + Promotion concurrency etc.
ALTER TABLE eventorch.events
    ADD COLUMN planning_phase_status     VARCHAR(20) NOT NULL DEFAULT 'INACTIVE',
    ADD COLUMN promotion_phase_status    VARCHAR(20) NOT NULL DEFAULT 'INACTIVE',
    ADD COLUMN coordination_phase_status VARCHAR(20) NOT NULL DEFAULT 'INACTIVE',
    ADD COLUMN event_day_phase_status    VARCHAR(20) NOT NULL DEFAULT 'INACTIVE',
    ADD COLUMN post_event_phase_status   VARCHAR(20) NOT NULL DEFAULT 'INACTIVE';

-- Migrate existing single-status data to per-phase states
UPDATE eventorch.events
SET
    planning_phase_status = CASE
        WHEN status = 'PLANNING'  THEN 'ACTIVE'
        WHEN status = 'CANCELLED' THEN 'INACTIVE'
        ELSE 'COMPLETED'
    END,
    coordination_phase_status = CASE
        WHEN status = 'COORDINATION'              THEN 'ACTIVE'
        WHEN status IN ('EXECUTION', 'COMPLETED') THEN 'COMPLETED'
        ELSE 'INACTIVE'
    END,
    event_day_phase_status = CASE
        WHEN status = 'EXECUTION' THEN 'ACTIVE'
        WHEN status = 'COMPLETED' THEN 'COMPLETED'
        ELSE 'INACTIVE'
    END,
    post_event_phase_status = CASE
        WHEN status = 'COMPLETED' THEN 'ACTIVE'
        ELSE 'INACTIVE'
    END;
