CREATE TABLE IF NOT EXISTS eventorch.external_portal_accesses (
    id                  UUID PRIMARY KEY,
    created_at          TIMESTAMPTZ NOT NULL,
    updated_at          TIMESTAMPTZ NOT NULL,
    organization_id     UUID NOT NULL,
    event_id            UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    audience            VARCHAR(30) NOT NULL,
    access_status       VARCHAR(20) NOT NULL,
    client_contact_id   UUID REFERENCES eventorch.event_client_contacts(id) ON DELETE CASCADE,
    provider_id         UUID REFERENCES eventorch.providers(id) ON DELETE CASCADE,
    display_name        VARCHAR(255) NOT NULL,
    email               VARCHAR(320),
    token               VARCHAR(64) NOT NULL UNIQUE,
    invited_at          TIMESTAMPTZ NOT NULL,
    activated_at        TIMESTAMPTZ,
    revoked_at          TIMESTAMPTZ,
    last_accessed_at    TIMESTAMPTZ,
    CONSTRAINT chk_external_portal_access_identity
        CHECK (
            (client_contact_id IS NOT NULL AND provider_id IS NULL)
            OR
            (client_contact_id IS NULL AND provider_id IS NOT NULL)
        )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_external_portal_client_unique
    ON eventorch.external_portal_accesses(event_id, audience, client_contact_id)
    WHERE client_contact_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_external_portal_vendor_unique
    ON eventorch.external_portal_accesses(event_id, audience, provider_id)
    WHERE provider_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_external_portal_access_token
    ON eventorch.external_portal_accesses(token);

ALTER TABLE eventorch.approvals
    ADD COLUMN IF NOT EXISTS recipient_contact_id UUID REFERENCES eventorch.event_client_contacts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_approvals_recipient_contact
    ON eventorch.approvals(recipient_contact_id, created_at DESC);
