-- Stores the reviewed Coordination generation proposal separately from the
-- committed workstream/service records. This lets planners preview the
-- deterministic plan before it overwrites or creates operational rows.
ALTER TABLE eventorch.corporate_event_plans
    ADD COLUMN IF NOT EXISTS coordination_proposal_from_concept_locked_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS coordination_proposed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS coordination_proposal_catalog_version VARCHAR(80),
    ADD COLUMN IF NOT EXISTS coordination_proposal_json TEXT;
