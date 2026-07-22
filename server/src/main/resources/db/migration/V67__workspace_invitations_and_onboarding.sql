ALTER TABLE eventorch.users
    ADD COLUMN onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE eventorch.workspace_invitations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id            UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    invited_by_user_id  UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    email               VARCHAR(255) NOT NULL,
    display_name        VARCHAR(255),
    event_role          VARCHAR(30)  NOT NULL DEFAULT 'COLLABORATOR',
    token               VARCHAR(255) NOT NULL UNIQUE,
    status              VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    expires_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_workspace_invitations_token   ON eventorch.workspace_invitations(token);
CREATE INDEX idx_workspace_invitations_event   ON eventorch.workspace_invitations(event_id);
CREATE INDEX idx_workspace_invitations_email   ON eventorch.workspace_invitations(email);
