-- ============================================================================
-- V7__provider_invitations.sql
-- Provider invitation aggregate: tracks the outbound invite to a provider when
-- they are attached to a Service, plus the accept/decline reply that flips
-- the Service status through the existing state machine.
-- ============================================================================

CREATE TABLE eventorch.provider_invitations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID         NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    service_id      UUID         NOT NULL REFERENCES eventorch.services(id)      ON DELETE CASCADE,
    provider_id     UUID         NOT NULL REFERENCES eventorch.providers(id)     ON DELETE CASCADE,
    token           VARCHAR(64)  NOT NULL UNIQUE,
    status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING','ACCEPTED','DECLINED','EXPIRED','CANCELLED')),
    channel         VARCHAR(20)  NOT NULL
                    CHECK (channel IN ('LOGGING','WHATSAPP')),
    phone_snapshot  VARCHAR(30)  NOT NULL,
    sent_at         TIMESTAMPTZ  NOT NULL,
    responded_at    TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ  NOT NULL,
    version         BIGINT       NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_provider_invitations_org
    ON eventorch.provider_invitations(organization_id);

CREATE INDEX idx_provider_invitations_service
    ON eventorch.provider_invitations(service_id);

CREATE UNIQUE INDEX idx_provider_invitations_pending_pair
    ON eventorch.provider_invitations(service_id, provider_id)
    WHERE status = 'PENDING';

CREATE INDEX idx_provider_invitations_expiry
    ON eventorch.provider_invitations(expires_at)
    WHERE status = 'PENDING';
