-- Multi-tenant identity refactor: one identity (users) can belong to many
-- organizations, each with an independent per-org role. The org-level role
-- moves off users onto organization_memberships; org teams never cross.
-- Backfill runs BEFORE the column drops so every existing user keeps exactly
-- their current org + role as their first membership.

CREATE TABLE eventorch.organization_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    user_id UUID NOT NULL REFERENCES eventorch.users (id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES eventorch.organizations (id) ON DELETE CASCADE,
    org_role VARCHAR(20) NOT NULL CHECK (
        org_role IN ('ORG_ADMIN', 'ORG_MEMBER')
    ),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (
        status IN ('ACTIVE', 'SUSPENDED')
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_org_membership UNIQUE (user_id, organization_id)
);

CREATE INDEX idx_org_memberships_org ON eventorch.organization_memberships (organization_id);

INSERT INTO
    eventorch.organization_memberships (
        user_id,
        organization_id,
        org_role,
        created_at
    )
SELECT
    id,
    organization_id,
    role,
    created_at
FROM eventorch.users;

-- Pin refresh tokens to the active org so token rotation preserves the org
-- context. Nullable: rows minted before this migration fall back to the
-- user's default (oldest active) membership on refresh.
ALTER TABLE eventorch.refresh_tokens
ADD COLUMN organization_id UUID REFERENCES eventorch.organizations (id) ON DELETE CASCADE;

-- The identity is now org-free; org role and org link live on memberships.
ALTER TABLE eventorch.users DROP COLUMN role;

ALTER TABLE eventorch.users DROP COLUMN organization_id;