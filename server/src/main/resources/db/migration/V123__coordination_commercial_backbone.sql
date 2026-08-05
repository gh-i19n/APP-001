-- ADR-020 introduces the replacement Coordination bounded context.
--
-- These tables deliberately do not reuse the legacy budget, service, or
-- workstream foreign keys. Approved scope now creates delivery packages;
-- commercial records constrain and report those packages instead of creating
-- scope from budget categories.

CREATE TABLE eventorch.commercial_guardrails (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL UNIQUE REFERENCES eventorch.events(id) ON DELETE CASCADE,
    currency VARCHAR(10) NOT NULL,
    target_amount NUMERIC(20, 2),
    ceiling_amount NUMERIC(20, 2) NOT NULL,
    assumptions TEXT,
    status VARCHAR(20) NOT NULL,
    confirmed_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE eventorch.coordination_plans (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL UNIQUE REFERENCES eventorch.events(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL,
    concept_baseline_version INTEGER,
    latest_baseline_version INTEGER NOT NULL DEFAULT 0,
    activated_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE eventorch.delivery_packages (
    id UUID PRIMARY KEY,
    coordination_plan_id UUID NOT NULL
        REFERENCES eventorch.coordination_plans(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    package_code VARCHAR(30) NOT NULL,
    name VARCHAR(255) NOT NULL,
    outcome TEXT NOT NULL,
    scope TEXT NOT NULL,
    delivery_strategy VARCHAR(30) NOT NULL,
    lifecycle_status VARCHAR(30) NOT NULL,
    health VARCHAR(20) NOT NULL,
    budget_treatment VARCHAR(30) NOT NULL,
    reporting_category VARCHAR(120),
    source_type VARCHAR(30) NOT NULL,
    source_reference VARCHAR(255),
    target_start_date DATE,
    target_end_date DATE,
    accepted_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_delivery_package_code UNIQUE (event_id, package_code)
);

CREATE INDEX idx_delivery_packages_plan
    ON eventorch.delivery_packages(coordination_plan_id, active, created_at);

CREATE TABLE eventorch.package_assignments (
    id UUID PRIMARY KEY,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    team_member_id UUID NOT NULL
        REFERENCES eventorch.event_team_members(id) ON DELETE RESTRICT,
    assignment_role VARCHAR(30) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    assigned_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_package_assignment
        UNIQUE (delivery_package_id, team_member_id, assignment_role)
);

CREATE UNIQUE INDEX uq_package_accountable_owner
    ON eventorch.package_assignments(delivery_package_id)
    WHERE assignment_role = 'ACCOUNTABLE' AND active = TRUE;

CREATE TABLE eventorch.commercial_budgets (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL UNIQUE REFERENCES eventorch.events(id) ON DELETE CASCADE,
    currency VARCHAR(10) NOT NULL,
    authorised_amount NUMERIC(20, 2) NOT NULL DEFAULT 0,
    contingency_amount NUMERIC(20, 2) NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL,
    latest_baseline_version INTEGER NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE eventorch.package_allocations (
    id UUID PRIMARY KEY,
    commercial_budget_id UUID NOT NULL
        REFERENCES eventorch.commercial_budgets(id) ON DELETE CASCADE,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    label VARCHAR(255) NOT NULL,
    funding_treatment VARCHAR(30) NOT NULL,
    amount NUMERIC(20, 2) NOT NULL,
    notes TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_package_allocations_budget
    ON eventorch.package_allocations(commercial_budget_id, active, created_at);
CREATE INDEX idx_package_allocations_package
    ON eventorch.package_allocations(delivery_package_id, active, created_at);

CREATE TABLE eventorch.service_engagements (
    id UUID PRIMARY KEY,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    brief TEXT NOT NULL,
    lifecycle_status VARCHAR(30) NOT NULL,
    provider_id UUID,
    selected_proposal_id UUID,
    target_delivery_date DATE,
    accepted_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_service_engagements_package
    ON eventorch.service_engagements(delivery_package_id, active, created_at);

CREATE TABLE eventorch.package_deliverables (
    id UUID PRIMARY KEY,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    service_engagement_id UUID
        REFERENCES eventorch.service_engagements(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    acceptance_criteria TEXT NOT NULL,
    status VARCHAR(30) NOT NULL,
    owner_team_member_id UUID
        REFERENCES eventorch.event_team_members(id) ON DELETE SET NULL,
    due_date DATE,
    accepted_by UUID,
    accepted_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_package_deliverables_package
    ON eventorch.package_deliverables(delivery_package_id, status, due_date);

CREATE TABLE eventorch.commercial_ledger_entries (
    id UUID PRIMARY KEY,
    commercial_budget_id UUID NOT NULL
        REFERENCES eventorch.commercial_budgets(id) ON DELETE CASCADE,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE RESTRICT,
    package_allocation_id UUID
        REFERENCES eventorch.package_allocations(id) ON DELETE SET NULL,
    service_engagement_id UUID
        REFERENCES eventorch.service_engagements(id) ON DELETE SET NULL,
    parent_entry_id UUID
        REFERENCES eventorch.commercial_ledger_entries(id) ON DELETE RESTRICT,
    supersedes_entry_id UUID
        REFERENCES eventorch.commercial_ledger_entries(id) ON DELETE RESTRICT,
    entry_type VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    amount NUMERIC(20, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    reference VARCHAR(120),
    description TEXT,
    effective_date DATE,
    created_by UUID NOT NULL,
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_commercial_ledger_budget
    ON eventorch.commercial_ledger_entries(commercial_budget_id, created_at);
CREATE INDEX idx_commercial_ledger_package
    ON eventorch.commercial_ledger_entries(delivery_package_id, created_at);

CREATE TABLE eventorch.commercial_baseline_versions (
    id UUID PRIMARY KEY,
    coordination_plan_id UUID NOT NULL
        REFERENCES eventorch.coordination_plans(id) ON DELETE CASCADE,
    commercial_budget_id UUID NOT NULL
        REFERENCES eventorch.commercial_budgets(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    approval_id UUID,
    baselined_by UUID NOT NULL,
    baselined_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_commercial_baseline_version
        UNIQUE (coordination_plan_id, version_number)
);

