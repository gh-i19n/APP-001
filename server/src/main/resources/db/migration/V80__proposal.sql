CREATE TABLE proposals (
    id                      UUID          NOT NULL PRIMARY KEY,
    service_requirement_id  UUID          NOT NULL,
    provider_id             UUID          NOT NULL,
    offering_id             UUID,
    invitation_id           UUID,
    title                   VARCHAR(255)  NOT NULL,
    proposed_scope          TEXT,
    proposed_amount         NUMERIC(20, 2),
    currency                VARCHAR(10)   NOT NULL DEFAULT 'GBP',
    valid_until             DATE,
    status                  VARCHAR(20)   NOT NULL DEFAULT 'DRAFT',
    terms                   TEXT,
    submitted_at            TIMESTAMPTZ,
    reviewed_by             UUID,
    reviewed_at             TIMESTAMPTZ,
    review_notes            TEXT,
    version                 INT           NOT NULL DEFAULT 1,
    created_at              TIMESTAMPTZ   NOT NULL,
    updated_at              TIMESTAMPTZ   NOT NULL
);

CREATE INDEX idx_proposals_service_requirement_id ON proposals(service_requirement_id);
CREATE INDEX idx_proposals_provider_id            ON proposals(provider_id);

ALTER TABLE service_requirements
    ADD COLUMN accepted_proposal_id UUID REFERENCES proposals(id) ON DELETE SET NULL;
