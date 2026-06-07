CREATE TABLE eventorch.big_idea_review_tokens (
    id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id        UUID         NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    token          VARCHAR(64)  NOT NULL,
    client_name    VARCHAR(255),
    client_email   VARCHAR(255),
    status         VARCHAR(24)  NOT NULL DEFAULT 'PENDING'
                   CHECK (status IN ('PENDING', 'APPROVED', 'CHANGES_REQUESTED')),
    client_comment TEXT,
    expires_at     TIMESTAMPTZ  NOT NULL,
    reviewed_at    TIMESTAMPTZ,
    created_by     UUID         NOT NULL REFERENCES eventorch.users(id),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version        BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT big_idea_review_tokens_token_uq UNIQUE (token)
);

CREATE INDEX idx_big_idea_review_tokens_plan ON eventorch.big_idea_review_tokens(plan_id, created_at DESC);
