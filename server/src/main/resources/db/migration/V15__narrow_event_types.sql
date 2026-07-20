-- ============================================================================
-- V15__narrow_event_types.sql
-- Remove legacy event types (WEDDING, FESTIVAL, INTERNAL_OPS, OTHER) from the
-- events.event_type CHECK constraint. Corporate-only platform.
-- ============================================================================

ALTER TABLE eventorch.events
DROP CONSTRAINT IF EXISTS events_event_type_check;

ALTER TABLE eventorch.events
ADD CONSTRAINT events_event_type_check CHECK (
    event_type IN (
        'CORPORATE_EVENT',
        'CONFERENCE',
        'TRAINING_BOOTCAMP',
        'PRODUCT_LAUNCH'
    )
);