CREATE TABLE eventorch.organization_client_contacts (
    id              UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    email           VARCHAR(255) NOT NULL,
    role            VARCHAR(100),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT organization_client_contacts_org_email_uq
        UNIQUE (organization_id, email)
);

CREATE INDEX idx_organization_client_contacts_org
    ON eventorch.organization_client_contacts(organization_id, name);
