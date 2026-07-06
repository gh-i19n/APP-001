-- ============================================================================
-- V14__corporate_planning_schema.sql
-- Corporate event planning tables — PlanningBrief, ExtractionResult,
-- CorporateEventPlan, MissingField, PlannerAssumption, Workstream,
-- ServiceRequirement, DependencyEdge, RiskItem.
-- ============================================================================

-- --------------------------------------------------------------------------
-- 1. PLANNING BRIEFS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.planning_briefs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id   UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id          UUID REFERENCES eventorch.events(id) ON DELETE SET NULL,
    raw_text          TEXT,
    document_url      TEXT,
    source_type       VARCHAR(20) NOT NULL DEFAULT 'PASTED'
                      CHECK (source_type IN ('PASTED','UPLOADED','PROPOSAL')),
    status            VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
                      CHECK (status IN (
                        'DRAFT','EXTRACTION_PENDING','EXTRACTION_COMPLETE',
                        'NEEDS_PLANNER_REVIEW','PLANNING_READY','PLANNING_APPROVED',
                        'UNSUPPORTED_EVENT_TYPE','FAILED_EXTRACTION'
                      )),
    created_by        UUID NOT NULL REFERENCES eventorch.users(id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_briefs_org    ON eventorch.planning_briefs(organization_id);
CREATE INDEX IF NOT EXISTS idx_briefs_event  ON eventorch.planning_briefs(event_id);
CREATE INDEX IF NOT EXISTS idx_briefs_status ON eventorch.planning_briefs(organization_id, status);

-- --------------------------------------------------------------------------
-- 2. EXTRACTION RESULTS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.extraction_results (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brief_id          UUID NOT NULL REFERENCES eventorch.planning_briefs(id) ON DELETE CASCADE,
    raw_ai_response   TEXT,
    parsed_json       JSONB,
    confidence        DECIMAL(5,4),
    status            VARCHAR(30) NOT NULL DEFAULT 'EXTRACTION_PENDING'
                      CHECK (status IN (
                        'DRAFT','EXTRACTION_PENDING','EXTRACTION_COMPLETE',
                        'NEEDS_PLANNER_REVIEW','PLANNING_READY','PLANNING_APPROVED',
                        'UNSUPPORTED_EVENT_TYPE','FAILED_EXTRACTION'
                      )),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_extraction_brief ON eventorch.extraction_results(brief_id);

-- --------------------------------------------------------------------------
-- 3. CORPORATE EVENT PLANS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.corporate_event_plans (
    id                             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brief_id                       UUID NOT NULL REFERENCES eventorch.planning_briefs(id) ON DELETE CASCADE,
    event_id                       UUID REFERENCES eventorch.events(id) ON DELETE SET NULL,
    event_name                     VARCHAR(255),
    category                       VARCHAR(30) NOT NULL DEFAULT 'CORPORATE_EVENT',
    primary_subtype                VARCHAR(50),
    secondary_subtypes             JSONB,
    classification_confidence      DECIMAL(5,4),
    classification_reason          TEXT,
    status                         VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
                                   CHECK (status IN (
                                     'DRAFT','EXTRACTION_PENDING','EXTRACTION_COMPLETE',
                                     'NEEDS_PLANNER_REVIEW','PLANNING_READY','PLANNING_APPROVED',
                                     'UNSUPPORTED_EVENT_TYPE','FAILED_EXTRACTION'
                                   )),
    planning_readiness_score       INTEGER,
    coordination_readiness_score   INTEGER,
    execution_readiness_score      INTEGER,
    normalized_schema_json         JSONB,
    generated_plan_json            JSONB,
    approved_at                    TIMESTAMPTZ,
    created_by                     UUID NOT NULL REFERENCES eventorch.users(id),
    created_at                     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_plan_brief  ON eventorch.corporate_event_plans(brief_id);
CREATE INDEX IF NOT EXISTS idx_plan_event  ON eventorch.corporate_event_plans(event_id);
CREATE INDEX IF NOT EXISTS idx_plan_status ON eventorch.corporate_event_plans(status);

-- --------------------------------------------------------------------------
-- 4. MISSING FIELDS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.missing_fields (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id         UUID NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    field_path      VARCHAR(255) NOT NULL,
    phase           VARCHAR(20) NOT NULL DEFAULT 'PLANNING'
                    CHECK (phase IN ('PLANNING','COORDINATION','EXECUTION')),
    severity        VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                    CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    question        TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                    CHECK (status IN ('OPEN','RESOLVED','DISMISSED')),
    resolved_value  TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_missing_plan  ON eventorch.missing_fields(plan_id);
CREATE INDEX IF NOT EXISTS idx_missing_phase ON eventorch.missing_fields(plan_id, phase);

-- --------------------------------------------------------------------------
-- 5. PLANNER ASSUMPTIONS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.planner_assumptions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id         UUID NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    assumption      TEXT NOT NULL,
    basis           TEXT,
    needs_review    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assumption_plan ON eventorch.planner_assumptions(plan_id);

-- --------------------------------------------------------------------------
-- 6. WORKSTREAMS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.workstreams (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id         UUID NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    owner_role      VARCHAR(100),
    priority        VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                    CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workstream_plan ON eventorch.workstreams(plan_id);

-- --------------------------------------------------------------------------
-- 7. SERVICE REQUIREMENTS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.service_requirements (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id                UUID NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    service_name           VARCHAR(255) NOT NULL,
    category               VARCHAR(50) NOT NULL,
    status                 VARCHAR(20) NOT NULL DEFAULT 'REQUIRED'
                           CHECK (status IN (
                             'REQUIRED','OPTIONAL','NOT_APPLICABLE','CONFIRMED',
                             'MISSING','NEEDS_REVIEW'
                           )),
    required_phase         VARCHAR(20) NOT NULL DEFAULT 'PLANNING'
                           CHECK (required_phase IN ('PLANNING','COORDINATION','EXECUTION')),
    description            TEXT,
    dependencies_json      JSONB,
    risk_if_missing        TEXT,
    suggested_owner_role   VARCHAR(100),
    is_subtype_specific    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sr_plan     ON eventorch.service_requirements(plan_id);
CREATE INDEX IF NOT EXISTS idx_sr_category ON eventorch.service_requirements(plan_id, category);

-- --------------------------------------------------------------------------
-- 8. DEPENDENCY EDGES (planning graph)
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.dependency_edges (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id           UUID NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    from_node         VARCHAR(255) NOT NULL,
    to_node           VARCHAR(255) NOT NULL,
    dependency_type   VARCHAR(2) NOT NULL DEFAULT 'FS'
                      CHECK (dependency_type IN ('FS','SS','FF','SF')),
    criticality       VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                      CHECK (criticality IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    reason            TEXT,
    phase             VARCHAR(20) NOT NULL DEFAULT 'PLANNING',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_dep_edge UNIQUE (plan_id, from_node, to_node),
    CONSTRAINT chk_dep_no_self CHECK (from_node != to_node)
);

CREATE INDEX IF NOT EXISTS idx_dep_edge_plan ON eventorch.dependency_edges(plan_id);

-- --------------------------------------------------------------------------
-- 9. RISK ITEMS
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventorch.risk_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id         UUID NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    risk            TEXT NOT NULL,
    likelihood      VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                    CHECK (likelihood IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    impact          VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                    CHECK (impact IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    mitigation      TEXT,
    phase           VARCHAR(20) NOT NULL DEFAULT 'PLANNING',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_risk_plan  ON eventorch.risk_items(plan_id);
CREATE INDEX IF NOT EXISTS idx_risk_phase ON eventorch.risk_items(plan_id, phase);
