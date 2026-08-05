-- Client approval is Concept's exit gate. Repair approved events that were
-- locked while the redesigned UI no longer exposed the old manual lifecycle
-- buttons, then establish the empty ADR-020 Coordination roots from the
-- confirmed commercial authority. No delivery packages are invented here.
UPDATE eventorch.events
SET
    concept_stage_status = 'COMPLETE',
    coordination_stage_status = CASE
        WHEN coordination_stage_status = 'NOT_STARTED' THEN 'IN_PROGRESS'
        ELSE coordination_stage_status
    END,
    status = CASE
        WHEN status = 'PLANNING' THEN 'COORDINATION'
        ELSE status
    END,
    updated_at = NOW()
WHERE concept_locked_at IS NOT NULL
  AND concept_stage_status <> 'COMPLETE';

INSERT INTO eventorch.coordination_plans (
    id,
    event_id,
    status,
    latest_baseline_version,
    version,
    created_at,
    updated_at
)
SELECT
    gen_random_uuid(),
    event.id,
    'IN_PLANNING',
    0,
    0,
    NOW(),
    NOW()
FROM eventorch.events event
JOIN eventorch.commercial_guardrails guardrail ON guardrail.event_id = event.id
WHERE event.concept_locked_at IS NOT NULL
  AND guardrail.status = 'CONFIRMED'
  AND NOT EXISTS (
      SELECT 1
      FROM eventorch.coordination_plans plan
      WHERE plan.event_id = event.id
  );

INSERT INTO eventorch.commercial_budgets (
    id,
    event_id,
    currency,
    authorised_amount,
    contingency_amount,
    status,
    latest_baseline_version,
    version,
    created_at,
    updated_at
)
SELECT
    gen_random_uuid(),
    event.id,
    guardrail.currency,
    guardrail.ceiling_amount,
    0,
    'DRAFT',
    0,
    0,
    NOW(),
    NOW()
FROM eventorch.events event
JOIN eventorch.commercial_guardrails guardrail ON guardrail.event_id = event.id
WHERE event.concept_locked_at IS NOT NULL
  AND guardrail.status = 'CONFIRMED'
  AND NOT EXISTS (
      SELECT 1
      FROM eventorch.commercial_budgets budget
      WHERE budget.event_id = event.id
  );
