-- ============================================================================
-- V10__event_planning_assumptions.sql
-- Persist canonical event-level assumptions used by the Plan Engine.
-- ============================================================================

ALTER TABLE eventorch.events
    ADD COLUMN IF NOT EXISTS attendee_count INT,
    ADD COLUMN IF NOT EXISTS planning_budget DECIMAL(12,2);

ALTER TABLE eventorch.events
    ADD CONSTRAINT chk_event_attendee_count_positive
        CHECK (attendee_count IS NULL OR attendee_count > 0),
    ADD CONSTRAINT chk_event_planning_budget_non_negative
        CHECK (planning_budget IS NULL OR planning_budget >= 0);
