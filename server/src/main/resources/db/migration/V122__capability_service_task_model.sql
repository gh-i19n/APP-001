-- Collapses the workstream layer: capability now owns services and tasks
-- directly, as siblings that never nest.
--
-- The middle layer never earned its place. Thirteen lanes mapped onto nine
-- capabilities many-to-one, so the budget grouped money one way and the Master
-- Plan grouped work another, and neither view could be read against the other.

-- ── Retire the two capabilities that held no real delivery work ──────────────
--
-- EVENT_DEFINITION restated Concept-stage decisions the plan already records.
-- COMMERCIAL_AND_PROCUREMENT restated the per-service proposal and approval
-- lifecycle. Neither owned an external service, so nothing purchased is lost.
-- Their money moves to RISK_AND_COMPLIANCE, a heading that owns real services.
UPDATE eventorch.budget_lines
SET capability_type = 'RISK_AND_COMPLIANCE'
WHERE capability_type IN ('EVENT_DEFINITION', 'COMMERCIAL_AND_PROCUREMENT');

-- Deactivated rather than deleted: a retired control account may still be
-- referenced by historical reporting, and losing the row would make old
-- figures unreadable.
UPDATE eventorch.cost_categories
SET active = FALSE, updated_at = NOW()
WHERE code IN ('EVENT_DEFINITION', 'COMMERCIAL_AND_PROCUREMENT')
  AND organization_id IS NULL;

-- ── Rename the permission tier that outlived its structure ──────────────────
--
-- WORKSTREAM_LEAD was never about workstreams: it grants EDIT_PLAN and sits
-- between the lead planner and a single service's owner. The authority level
-- survives the layer it was named after.
UPDATE eventorch.event_team_members
SET event_role = 'DELIVERY_LEAD'
WHERE event_role = 'WORKSTREAM_LEAD';

UPDATE eventorch.workspace_invitations
SET event_role = 'DELIVERY_LEAD'
WHERE event_role = 'WORKSTREAM_LEAD';

-- ── Services and tasks attach to a capability, not a lane ───────────────────
--
-- A service reports under the same heading its money does, so the service and
-- its budget line can finally be read against each other. Nullable because a
-- planner-created service may not be placed yet — a state to surface, not to
-- guess at.
ALTER TABLE eventorch.service_requirements
    ADD COLUMN capability_type VARCHAR(60);

ALTER TABLE eventorch.service_requirements
    DROP COLUMN IF EXISTS workstream_id;

ALTER TABLE eventorch.budget_lines
    DROP COLUMN IF EXISTS workstream_id;

-- Catalog responsibilities become tasks owned by a capability. Re-pointing the
-- existing projections keeps My Work, assignment, and comments intact rather
-- than orphaning them.
--
-- A capability is an enum heading, not a row, so it has no UUID for
-- parent_context_id to hold. The parent is identified by name instead, in its
-- own column: reusing the UUID column would mean inventing synthetic ids for
-- seven fixed constants, and every read would need a lookup table to get back
-- to the name it started with.
ALTER TABLE eventorch.work_items
    ADD COLUMN parent_context_key VARCHAR(60);

CREATE INDEX idx_work_items_parent_context_key
    ON eventorch.work_items (organization_id, event_id, parent_context_type, parent_context_key);

UPDATE eventorch.work_items
SET context_type = 'TASK', parent_context_type = 'CAPABILITY'
WHERE context_type = 'WORKSTREAM_RESPONSIBILITY';

-- The old parent pointed at a workstreams row that this migration drops below,
-- so it is cleared rather than left dangling at a table that no longer exists.
-- parent_context_key is deliberately left NULL: the lane a task hung off does
-- not map cleanly onto one capability (that many-to-one mismatch is why the
-- layer is being removed), so re-deriving it here would be guesswork. Any such
-- task reappears under its correct capability on the next plan regeneration.
UPDATE eventorch.work_items
SET parent_context_id = NULL
WHERE parent_context_type = 'CAPABILITY';

DROP TABLE IF EXISTS eventorch.workstreams;
