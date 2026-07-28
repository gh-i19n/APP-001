CREATE TABLE eventorch.procurement_rfps (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    service_engagement_id UUID NOT NULL
        REFERENCES eventorch.service_engagements(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    scope TEXT NOT NULL,
    evaluation_criteria TEXT NOT NULL,
    response_deadline DATE,
    status VARCHAR(30) NOT NULL,
    issued_at TIMESTAMPTZ,
    awarded_at TIMESTAMPTZ,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX uq_procurement_rfps_active_engagement
    ON eventorch.procurement_rfps(service_engagement_id)
    WHERE active = TRUE;
CREATE INDEX idx_procurement_rfps_event
    ON eventorch.procurement_rfps(event_id, active, created_at);

CREATE TABLE eventorch.rfp_candidates (
    id UUID PRIMARY KEY,
    rfp_id UUID NOT NULL
        REFERENCES eventorch.procurement_rfps(id) ON DELETE CASCADE,
    provider_id UUID NOT NULL
        REFERENCES eventorch.providers(id) ON DELETE RESTRICT,
    provider_name VARCHAR(255) NOT NULL,
    contact_email VARCHAR(320),
    contact_phone VARCHAR(30),
    status VARCHAR(30) NOT NULL,
    invited_at TIMESTAMPTZ,
    responded_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_rfp_candidate_provider UNIQUE (rfp_id, provider_id)
);

CREATE INDEX idx_rfp_candidates_rfp
    ON eventorch.rfp_candidates(rfp_id, created_at);

CREATE TABLE eventorch.rfp_proposals (
    id UUID PRIMARY KEY,
    rfp_id UUID NOT NULL
        REFERENCES eventorch.procurement_rfps(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL
        REFERENCES eventorch.rfp_candidates(id) ON DELETE CASCADE,
    proposed_amount NUMERIC(20, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    delivery_summary TEXT NOT NULL,
    terms TEXT,
    valid_until DATE,
    status VARCHAR(30) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_rfp_proposal_candidate UNIQUE (rfp_id, candidate_id)
);

CREATE INDEX idx_rfp_proposals_rfp
    ON eventorch.rfp_proposals(rfp_id, status, created_at);
