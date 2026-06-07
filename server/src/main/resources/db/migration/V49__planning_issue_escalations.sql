CREATE TABLE eventorch.planning_issue_escalations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    issue_id    UUID NOT NULL REFERENCES eventorch.planning_issue(id) ON DELETE CASCADE,
    token       VARCHAR(64) NOT NULL,
    client_name VARCHAR(255),
    client_email VARCHAR(255),
    status      VARCHAR(12) NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'ANSWERED')),
    answer_json TEXT,
    expires_at  TIMESTAMPTZ NOT NULL,
    answered_at TIMESTAMPTZ,
    created_by  UUID NOT NULL REFERENCES eventorch.users(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT planning_issue_escalations_token_uq UNIQUE (token)
);
CREATE INDEX idx_pie_issue ON eventorch.planning_issue_escalations(issue_id, created_at DESC);
