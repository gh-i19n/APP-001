-- ============================================================================
-- V75__provider_offerings.sql
-- Provider Offering: vendor service capabilities separate from event requirements
-- ============================================================================

CREATE TABLE IF NOT EXISTS eventorch.provider_offerings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id     UUID NOT NULL REFERENCES eventorch.providers(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    category        VARCHAR(50) NOT NULL,
    description     TEXT,
    event_types     TEXT,
    locations       TEXT,
    pricing_model   VARCHAR(30) DEFAULT 'QUOTED'
                    CHECK (pricing_model IN ('FIXED','HOURLY','PER_ATTENDEE','PER_DAY','QUOTED','FREE')),
    capacity        INT,
    lead_time_days  INT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_provider_offerings_provider ON eventorch.provider_offerings(provider_id);
CREATE INDEX idx_provider_offerings_category ON eventorch.provider_offerings(category);

-- ============================================================================
-- Provider Assignment: Links a provider to a service requirement
-- ============================================================================

CREATE TABLE IF NOT EXISTS eventorch.provider_assignments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_requirement_id  UUID NOT NULL REFERENCES eventorch.service_requirements(id) ON DELETE CASCADE,
    provider_id             UUID NOT NULL REFERENCES eventorch.providers(id) ON DELETE RESTRICT,
    offering_id             UUID REFERENCES eventorch.provider_offerings(id) ON DELETE SET NULL,
    status                  VARCHAR(30) NOT NULL DEFAULT 'PROPOSED'
                            CHECK (status IN (
                                'PROPOSED','PENDING_ACCEPTANCE','ACCEPTED',
                                'DECLINED','ACTIVE','COMPLETED','CANCELLED'
                            )),
    agreed_scope            TEXT,
    agreed_cost             DECIMAL(12,2),
    contract_reference      VARCHAR(255),
    start_date              DATE,
    end_date                DATE,
    invitation_id           UUID REFERENCES eventorch.provider_invitations(id) ON DELETE SET NULL,
    assigned_by             UUID NOT NULL REFERENCES eventorch.users(id),
    assigned_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_provider_assignment UNIQUE (service_requirement_id, provider_id)
);

CREATE INDEX idx_provider_assignments_service ON eventorch.provider_assignments(service_requirement_id);
CREATE INDEX idx_provider_assignments_provider ON eventorch.provider_assignments(provider_id);
