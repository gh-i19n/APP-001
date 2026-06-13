-- ============================================================================
-- V76__service_requirement_lifecycle.sql
-- Phase 3: 19-state lifecycle, structured deliverables, lightweight tasks
-- ============================================================================

-- 1. Add lifecycle_status to service_requirements (19-state procurement/delivery progression)
ALTER TABLE eventorch.service_requirements
    ADD COLUMN IF NOT EXISTS lifecycle_status VARCHAR(30) NOT NULL DEFAULT 'IDENTIFIED'
    CHECK (lifecycle_status IN (
        'IDENTIFIED',
        'DRAFT',
        'DEFINED',
        'PENDING_INTERNAL_APPROVAL',
        'APPROVED_FOR_SOURCING',
        'SOURCING',
        'PROPOSALS_RECEIVED',
        'PROVIDER_SELECTED',
        'PENDING_CLIENT_APPROVAL',
        'APPROVED',
        'CONTRACTING',
        'ASSIGNED',
        'IN_PROGRESS',
        'AT_RISK',
        'DELIVERED',
        'PENDING_ACCEPTANCE',
        'ACCEPTED',
        'INVOICED',
        'PAID',
        'CLOSED'
    ));

-- 2. Structured deliverables table (replaces deliverables_json on service_requirements)
CREATE TABLE IF NOT EXISTS eventorch.deliverables (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_requirement_id  UUID NOT NULL REFERENCES eventorch.service_requirements(id) ON DELETE CASCADE,
    description             TEXT NOT NULL,
    status                  VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED'
                            CHECK (status IN (
                                'NOT_STARTED','IN_PROGRESS','SUBMITTED',
                                'UNDER_REVIEW','APPROVED','REJECTED','COMPLETED'
                            )),
    due_date                DATE,
    assigned_to             VARCHAR(255),
    acceptance_criteria     TEXT,
    sort_order              INT NOT NULL DEFAULT 0,
    created_by              UUID NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_deliverables_service ON eventorch.deliverables(service_requirement_id);
CREATE INDEX idx_deliverables_status ON eventorch.deliverables(service_requirement_id, status);

-- 3. Lightweight tasks table (linked to service requirements)
CREATE TABLE IF NOT EXISTS eventorch.service_tasks (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_requirement_id  UUID NOT NULL REFERENCES eventorch.service_requirements(id) ON DELETE CASCADE,
    title                   VARCHAR(500) NOT NULL,
    description             TEXT,
    status                  VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                            CHECK (status IN (
                                'PENDING','READY','IN_PROGRESS',
                                'COMPLETED','BLOCKED','CANCELLED'
                            )),
    priority                VARCHAR(10) NOT NULL DEFAULT 'MEDIUM'
                            CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
    assigned_to             UUID,
    due_date                DATE,
    sort_order              INT NOT NULL DEFAULT 0,
    created_by              UUID NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_service_tasks_service ON eventorch.service_tasks(service_requirement_id);
CREATE INDEX idx_service_tasks_status ON eventorch.service_tasks(service_requirement_id, status);
