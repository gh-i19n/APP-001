CREATE TABLE eventorch.organization_invitations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    invited_by_user_id  UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    email               VARCHAR(255) NOT NULL,
    org_role            VARCHAR(20) NOT NULL DEFAULT 'ORG_MEMBER',
    token               VARCHAR(255) NOT NULL UNIQUE,
    status              VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    delivery_status     VARCHAR(20) NOT NULL DEFAULT 'NOT_CONFIGURED',
    expires_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_organization_invitation_role CHECK (org_role IN ('ORG_ADMIN', 'ORG_MEMBER')),
    CONSTRAINT chk_organization_invitation_status CHECK (status IN ('PENDING', 'ACCEPTED', 'REVOKED')),
    CONSTRAINT chk_organization_invitation_delivery CHECK (delivery_status IN ('SENT', 'FAILED', 'NOT_CONFIGURED'))
);

CREATE INDEX idx_organization_invitations_org_status
    ON eventorch.organization_invitations(organization_id, status, created_at DESC);
CREATE UNIQUE INDEX uq_organization_invitations_pending_email
    ON eventorch.organization_invitations(organization_id, email)
    WHERE status = 'PENDING';
