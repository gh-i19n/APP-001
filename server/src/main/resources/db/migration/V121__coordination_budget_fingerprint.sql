-- Records the budget the committed Coordination lanes were generated from.
--
-- Generation reads the approved budget lines to decide which services exist, so
-- a budget edit silently invalidates the committed plan. Detecting that by
-- scanning surviving lines for a recent updated_at could never see a *deletion*
-- — the row and its timestamp are both gone — which is exactly the edit that
-- removes funding and should retire a lane.
--
-- A fingerprint of the whole funded line set is stored at generation instead.
-- Any add, edit, or removal changes it, and editing a value back to what it was
-- correctly reports no change.
--
-- Null means "generated before this column existed": those plans report no
-- budget drift until their next generation establishes a baseline, which is the
-- honest answer given the evidence was never recorded.
ALTER TABLE corporate_event_plans
    ADD COLUMN coordination_budget_fingerprint VARCHAR(64);

COMMENT ON COLUMN corporate_event_plans.coordination_budget_fingerprint IS
    'SHA-256 of the approved budget lines the committed Coordination plan was generated from; null for plans generated before the column existed.';
