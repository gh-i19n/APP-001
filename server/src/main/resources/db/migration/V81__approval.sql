CREATE TABLE approvals (
    id               UUID          NOT NULL PRIMARY KEY,
    event_id         UUID          NOT NULL,
    subject_type     VARCHAR(30)   NOT NULL,
    subject_id       UUID,
    title            VARCHAR(255)  NOT NULL,
    description      TEXT,
    status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT',
    requested_by     UUID          NOT NULL,
    token            VARCHAR(64)   UNIQUE,
    snapshot_json    TEXT,
    recipient_name   VARCHAR(255),
    recipient_email  VARCHAR(320),
    due_date         DATE,
    expires_at       TIMESTAMPTZ,
    sent_at          TIMESTAMPTZ,
    decided_at       TIMESTAMPTZ,
    decision         VARCHAR(20),
    decision_comment TEXT,
    created_at       TIMESTAMPTZ   NOT NULL,
    updated_at       TIMESTAMPTZ   NOT NULL
);

CREATE INDEX idx_approvals_event_id    ON approvals(event_id);
CREATE INDEX idx_approvals_subject     ON approvals(subject_type, subject_id);
CREATE INDEX idx_approvals_token       ON approvals(token) WHERE token IS NOT NULL;

ALTER TABLE service_requirements
    ADD COLUMN approval_request_id UUID REFERENCES approvals(id) ON DELETE SET NULL;
