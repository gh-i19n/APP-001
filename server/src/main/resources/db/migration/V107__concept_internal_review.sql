-- Internal review gate: before a concept can be sent to the client for
-- approval, a second team member (not the requester) must review and approve
-- it. Only one active (PENDING) request exists per event at a time; a prior
-- request is withdrawn when a new one is raised, and an approved review is
-- superseded when the concept is later reopened for amendment, forcing a
-- fresh review before it can be re-sent.

CREATE TABLE concept_internal_reviews (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES events(id),
    requested_by UUID NOT NULL,
    reviewer_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL,
    comment TEXT,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_concept_internal_reviews_event_id ON concept_internal_reviews (event_id);
