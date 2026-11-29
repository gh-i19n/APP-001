CREATE TABLE eventorch.brief_draft_sessions (
    token_hash VARCHAR(64) PRIMARY KEY,
    client_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '7 days'
);
CREATE INDEX brief_draft_sessions_client ON eventorch.brief_draft_sessions(client_hash, created_at);

CREATE TABLE eventorch.brief_drafts (
    id UUID PRIMARY KEY,
    session_hash VARCHAR(64) NOT NULL REFERENCES eventorch.brief_draft_sessions(token_hash),
    creation_key UUID NOT NULL,
    input_hash VARCHAR(64) NOT NULL,
    intent TEXT NOT NULL CHECK(length(intent) BETWEEN 10 AND 4000),
    lifecycle VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK(lifecycle IN ('ACTIVE','CONVERTED','DELETED')),
    revision INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '7 days',
    UNIQUE(session_hash, creation_key)
);
CREATE INDEX brief_drafts_expiry ON eventorch.brief_drafts(expires_at);

CREATE TABLE eventorch.brief_draft_revisions (
    draft_id UUID NOT NULL REFERENCES eventorch.brief_drafts(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL,
    content_json TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY(draft_id, revision)
);

CREATE TABLE eventorch.brief_draft_attempts (
    id UUID PRIMARY KEY,
    draft_id UUID NOT NULL REFERENCES eventorch.brief_drafts(id) ON DELETE CASCADE,
    session_hash VARCHAR(64) NOT NULL,
    request_key UUID NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    base_revision INTEGER NOT NULL,
    instruction TEXT NOT NULL CHECK(length(instruction) <= 4000),
    status VARCHAR(24) NOT NULL DEFAULT 'QUEUED'
        CHECK(status IN ('QUEUED','RUNNING','VALIDATING','SUCCEEDED','FAILED_RETRYABLE','FAILED_FINAL','CANCELLED','SUPERSEDED')),
    candidate_json TEXT,
    applied BOOLEAN NOT NULL DEFAULT false,
    error_code VARCHAR(40),
    message TEXT,
    provider VARCHAR(32),
    model VARCHAR(128),
    prompt_version VARCHAR(32) NOT NULL DEFAULT 'event-brief-v1',
    lease_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(draft_id, request_key)
);
CREATE UNIQUE INDEX brief_draft_one_active ON eventorch.brief_draft_attempts(draft_id)
    WHERE status IN ('QUEUED','RUNNING','VALIDATING');
CREATE INDEX brief_draft_queue ON eventorch.brief_draft_attempts(created_at) WHERE status='QUEUED';
CREATE INDEX brief_draft_quota ON eventorch.brief_draft_attempts(session_hash, created_at);

CREATE TABLE eventorch.brief_authoring_usage (
    bucket VARCHAR(72) NOT NULL,
    usage_day DATE NOT NULL DEFAULT CURRENT_DATE,
    attempts INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(bucket, usage_day)
);

CREATE TABLE eventorch.brief_draft_conversions (
    draft_id UUID PRIMARY KEY,
    revision INTEGER NOT NULL,
    organization_id UUID NOT NULL,
    actor_id UUID NOT NULL,
    request_key UUID NOT NULL,
    event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES eventorch.brief_documents(id) ON DELETE CASCADE,
    attempt_id UUID NOT NULL REFERENCES eventorch.brief_intake_attempts(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(organization_id, actor_id, request_key)
);
-- No FK to the public draft: expiry may erase guest content without erasing event evidence.
ALTER TABLE eventorch.brief_documents ADD COLUMN authoring_snapshot TEXT;
ALTER TABLE eventorch.brief_documents ADD COLUMN authoring_revision INTEGER;
ALTER TABLE eventorch.brief_documents DROP CONSTRAINT IF EXISTS brief_documents_source_check;
ALTER TABLE eventorch.brief_documents ADD CONSTRAINT brief_documents_source_check CHECK(source IN ('PASTED','UPLOADED','GENERATED'));
ALTER TABLE eventorch.event_field_metadata ADD COLUMN authoring_origin VARCHAR(32);
ALTER TABLE eventorch.event_field_metadata ADD COLUMN authoring_disposition VARCHAR(32);
