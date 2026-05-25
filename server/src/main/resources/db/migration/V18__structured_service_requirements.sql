-- ============================================================================
-- Structured planning service requirements.
-- Keeps existing shallow columns while adding operational capability JSON fields
-- and typed dependency graph node references for the Planning Phase.
-- ============================================================================

ALTER TABLE eventorch.service_requirements
    DROP CONSTRAINT IF EXISTS service_requirements_status_check;

ALTER TABLE eventorch.service_requirements
    ADD CONSTRAINT service_requirements_status_check CHECK (status IN (
        'IDENTIFIED',
        'REQUIRED',
        'OPTIONAL',
        'NOT_APPLICABLE',
        'SCOPED',
        'VALIDATED',
        'READY_FOR_COORDINATION',
        'CONFIRMED',
        'MISSING',
        'NEEDS_REVIEW'
    ));

ALTER TABLE eventorch.service_requirements
    ADD COLUMN IF NOT EXISTS service_code VARCHAR(120),
    ADD COLUMN IF NOT EXISTS priority VARCHAR(10) NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN IF NOT EXISTS workstream_id VARCHAR(120),
    ADD COLUMN IF NOT EXISTS source_json TEXT,
    ADD COLUMN IF NOT EXISTS owner_json TEXT,
    ADD COLUMN IF NOT EXISTS provider_json TEXT,
    ADD COLUMN IF NOT EXISTS scope_json TEXT,
    ADD COLUMN IF NOT EXISTS requirements_json TEXT,
    ADD COLUMN IF NOT EXISTS deliverables_json TEXT,
    ADD COLUMN IF NOT EXISTS timing_details_json TEXT,
    ADD COLUMN IF NOT EXISTS constraints_json TEXT,
    ADD COLUMN IF NOT EXISTS risk_ids_json TEXT,
    ADD COLUMN IF NOT EXISTS budget_line_ids_json TEXT,
    ADD COLUMN IF NOT EXISTS programme_item_ids_json TEXT,
    ADD COLUMN IF NOT EXISTS missing_field_ids_json TEXT,
    ADD COLUMN IF NOT EXISTS coordination_rules_json TEXT,
    ADD COLUMN IF NOT EXISTS readiness_json TEXT,
    ADD COLUMN IF NOT EXISTS lifecycle_json TEXT,
    ADD COLUMN IF NOT EXISTS validation_warnings_json TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_sr_plan_service_code
    ON eventorch.service_requirements(plan_id, service_code)
    WHERE service_code IS NOT NULL;

ALTER TABLE eventorch.workstreams
    ADD COLUMN IF NOT EXISTS workstream_code VARCHAR(120),
    ADD COLUMN IF NOT EXISTS service_ids_json TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_workstream_plan_code
    ON eventorch.workstreams(plan_id, workstream_code)
    WHERE workstream_code IS NOT NULL;

ALTER TABLE eventorch.risk_items
    ADD COLUMN IF NOT EXISTS risk_code VARCHAR(120),
    ADD COLUMN IF NOT EXISTS linked_service_ids_json TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_risk_plan_code
    ON eventorch.risk_items(plan_id, risk_code)
    WHERE risk_code IS NOT NULL;

ALTER TABLE eventorch.missing_fields
    ADD COLUMN IF NOT EXISTS linked_service_ids_json TEXT;

ALTER TABLE eventorch.dependency_edges
    ADD COLUMN IF NOT EXISTS dependency_code VARCHAR(160),
    ADD COLUMN IF NOT EXISTS from_type VARCHAR(30) NOT NULL DEFAULT 'SERVICE',
    ADD COLUMN IF NOT EXISTS from_id VARCHAR(120),
    ADD COLUMN IF NOT EXISTS to_type VARCHAR(30) NOT NULL DEFAULT 'SERVICE',
    ADD COLUMN IF NOT EXISTS to_id VARCHAR(120);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dep_edge_plan_code
    ON eventorch.dependency_edges(plan_id, dependency_code)
    WHERE dependency_code IS NOT NULL;
