-- Records which approved Concept baseline produced the Coordination plan.
-- This lets generation stay idempotent for the same client-approved package
-- and gives later Concept amendments a clear point where Coordination must be
-- regenerated or reviewed against a new baseline.
ALTER TABLE eventorch.corporate_event_plans
    ADD COLUMN IF NOT EXISTS coordination_generated_from_concept_locked_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS coordination_generated_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS coordination_catalog_version VARCHAR(80);

