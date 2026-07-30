CREATE TABLE eventorch.authorization_audits (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    event_id UUID,
    user_id UUID,
    action VARCHAR(80) NOT NULL,
    decision VARCHAR(10) NOT NULL,
    role VARCHAR(80),
    reason VARCHAR(160),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_authorization_audits_event_created
    ON eventorch.authorization_audits (event_id, created_at DESC);

CREATE INDEX idx_authorization_audits_user_created
    ON eventorch.authorization_audits (user_id, created_at DESC);
