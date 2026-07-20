-- Multi-party client sign-off: an approval may address more than one client
-- decision-maker. Each recipient decides independently; the parent approval
-- only settles to APPROVED once every recipient has approved, and settles
-- immediately to REJECTED/CHANGES_REQUESTED the moment any one recipient
-- responds that way. `approvals.recipient_*` columns keep meaning "the
-- primary recipient" (unchanged create/DRAFT flow); this table is the
-- authoritative per-recipient decision record, seeded with one row per
-- existing approval so today's single-recipient approvals are unaffected.

CREATE TABLE approval_recipients (
    id UUID PRIMARY KEY,
    approval_id UUID NOT NULL REFERENCES approvals(id),
    contact_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(320) NOT NULL,
    decision VARCHAR(20),
    decision_comment TEXT,
    decided_at TIMESTAMPTZ,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_approval_recipients_approval_id ON approval_recipients (approval_id);
CREATE INDEX idx_approval_recipients_contact_id ON approval_recipients (contact_id);

INSERT INTO approval_recipients (
    id, approval_id, contact_id, name, email, decision, decision_comment, decided_at,
    is_primary, created_at, updated_at
)
SELECT
    gen_random_uuid(), a.id, a.recipient_contact_id, a.recipient_name, a.recipient_email,
    a.decision, a.decision_comment, a.decided_at,
    TRUE, a.created_at, a.updated_at
FROM approvals a
WHERE a.recipient_contact_id IS NOT NULL;
