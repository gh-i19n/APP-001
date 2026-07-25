-- Wires the control-account model: a workstream reports under one chart-of-accounts
-- heading, and a budget line is baselined against exactly one workstream.
--
-- Before this, budget lines were classified by capability and workstreams were not
-- classified at all, so the Budget page and the Master Plan grouped the same work by
-- two unrelated vocabularies and disagreed on screen. Making the workstream the
-- control account gives every cost a single accountable owner, which is what makes
-- variance attributable at all.

-- The heading a lane reports under. Nullable: a planner-created lane may not have
-- been placed yet, and forcing a guess would file real money under the wrong heading.
ALTER TABLE eventorch.workstreams
    ADD COLUMN cost_category_id UUID REFERENCES eventorch.cost_categories (id);

CREATE INDEX idx_workstreams_cost_category_id
    ON eventorch.workstreams (cost_category_id);

-- budget_lines.workstream_id has existed since V79 but was never populated -- the
-- previous model deliberately left it unused. It now becomes the control-account
-- link, so it gets the referential integrity it never had. ON DELETE SET NULL
-- rather than CASCADE: archiving a lane must never delete the money.
ALTER TABLE eventorch.budget_lines
    ADD CONSTRAINT fk_budget_lines_workstream
    FOREIGN KEY (workstream_id) REFERENCES eventorch.workstreams (id) ON DELETE SET NULL;

CREATE INDEX idx_budget_lines_workstream_id
    ON eventorch.budget_lines (workstream_id);

-- Backfill 1: place every existing lane under its heading.
--
-- The mapping mirrors CorporateEventCatalog. Codes are stored in two forms -- plan
-- generation writes "workstream-venue-and-space", the catalog modal writes the bare
-- slug -- so both are matched. CorporateEventCatalogCostCategoryTest asserts this
-- list stays in step with the catalog; drift here would silently misfile budget.
WITH lane_category(slug, code) AS (
    VALUES
        ('venue-and-space',                'VENUE_AND_PRODUCTION'),
        ('programme-and-content',          'PROGRAMME_AND_EXPERIENCE'),
        ('registration-and-delegates',     'GUEST_MANAGEMENT'),
        ('catering-and-hospitality',       'HOSPITALITY_AND_TRAVEL'),
        ('av-production-and-tech',         'VENUE_AND_PRODUCTION'),
        ('branding-print-signage',         'MARKETING_AND_COMMS'),
        ('communications-and-marketing',   'MARKETING_AND_COMMS'),
        ('travel-accommodation-transport', 'HOSPITALITY_AND_TRAVEL'),
        ('risk-compliance-sustainability', 'RISK_AND_COMPLIANCE'),
        ('commercial-supplier-management', 'COMMERCIAL_AND_PROCUREMENT'),
        ('stakeholder-governance',         'EVENT_DEFINITION'),
        ('crew-and-staffing',              'TEAM_AND_DELIVERY'),
        ('product-demo-messaging',         'VENUE_AND_PRODUCTION'),
        ('media-pr',                       'MARKETING_AND_COMMS'),
        ('awards-protocol',                'PROGRAMME_AND_EXPERIENCE'),
        ('entertainment-stage',            'PROGRAMME_AND_EXPERIENCE'),
        ('governance-voting',              'EVENT_DEFINITION'),
        ('learning-design',                'PROGRAMME_AND_EXPERIENCE'),
        ('facilitator-mgmt',               'PROGRAMME_AND_EXPERIENCE'),
        ('exhibitor-management',           'GUEST_MANAGEMENT'),
        ('booth-floor-plan',               'VENUE_AND_PRODUCTION'),
        ('spokesperson-prep',              'MARKETING_AND_COMMS')
)
UPDATE eventorch.workstreams workstream
SET cost_category_id = category.id,
    updated_at = now()
FROM lane_category mapping
JOIN eventorch.cost_categories category
    ON category.code = mapping.code
   AND category.organization_id IS NULL
WHERE workstream.cost_category_id IS NULL
  AND regexp_replace(workstream.workstream_code, '^workstream-', '') = mapping.slug;

-- Backfill 2: baseline every existing budget line against a control account.
--
-- A line's capability names its heading; the lane is whichever of the event's
-- workstreams reports under that heading. Where a heading owns two lanes in the same
-- event -- Venue & Production covers both site operations and production -- the
-- answer is genuinely ambiguous, so the line is deliberately left unplaced for the
-- planner to resolve. Guessing would put real money in the wrong lane and make the
-- variance it produces untraceable, which is the failure this model exists to remove.
UPDATE eventorch.budget_lines line
SET workstream_id = resolved.workstream_id,
    updated_at = now()
FROM (
    SELECT
        budget_line.id AS budget_line_id,
        -- array_agg rather than min(): Postgres has no min() for uuid. The HAVING
        -- clause below guarantees exactly one distinct lane, so the first element
        -- is the only element.
        (array_agg(DISTINCT workstream.id))[1] AS workstream_id
    FROM eventorch.budget_lines budget_line
    JOIN eventorch.event_budgets budget
        ON budget.id = budget_line.event_budget_id
    JOIN eventorch.corporate_event_plans plan
        ON plan.event_id = budget.event_id
    JOIN eventorch.workstreams workstream
        ON workstream.plan_id = plan.id
       AND workstream.archived = FALSE
    JOIN eventorch.cost_categories category
        ON category.id = workstream.cost_category_id
    WHERE budget_line.workstream_id IS NULL
      AND budget_line.capability_type IS NOT NULL
      AND category.code = budget_line.capability_type
    GROUP BY budget_line.id
    HAVING count(DISTINCT workstream.id) = 1
) resolved
WHERE line.id = resolved.budget_line_id;
