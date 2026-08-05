-- ============================================================================
-- V120__two_event_types.sql
-- Reduce events.event_type to exactly two values: CORPORATE_EVENT and
-- SOCIAL_EVENT.
--
-- CONFERENCE, TRAINING_BOOTCAMP, and PRODUCT_LAUNCH described what an event
-- *is about*, not what kind of event it is. That is a distinction the brief
-- already makes far better than a dropdown can, and it duplicated the corporate
-- subtypes that were retired alongside this change: a product launch was
-- simultaneously an EventType and a CorporateEventSubtype, and nothing decided
-- which one governed. Both were guesses made before the brief was read.
--
-- No backend code ever branched on the three removed values -- every catalog
-- lookup, readiness rule, and generation path resolves EventType.CORPORATE_EVENT
-- explicitly -- so they carried no behaviour, only ambiguity in the picker.
--
-- Existing rows are folded into CORPORATE_EVENT. That is the correct target
-- rather than a guess: all three removed values describe corporate formats, and
-- the column has always defaulted to CORPORATE_EVENT. SOCIAL_EVENT is added for
-- the read-only distinction the Understanding of the Brief will set, and has no
-- rows yet by definition.
-- ============================================================================

-- Fold first, or the new constraint would reject rows still holding old values.
UPDATE eventorch.events
SET event_type = 'CORPORATE_EVENT'
WHERE event_type IN ('CONFERENCE', 'TRAINING_BOOTCAMP', 'PRODUCT_LAUNCH');

ALTER TABLE eventorch.events
    DROP CONSTRAINT IF EXISTS events_event_type_check;

ALTER TABLE eventorch.events
    ADD CONSTRAINT events_event_type_check
    CHECK (event_type IN ('CORPORATE_EVENT', 'SOCIAL_EVENT'));
