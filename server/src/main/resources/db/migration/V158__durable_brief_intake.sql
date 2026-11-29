ALTER TABLE eventorch.corporate_event_plans ADD COLUMN revision BIGINT NOT NULL DEFAULT 0;
ALTER TABLE eventorch.brief_understandings ADD COLUMN revision BIGINT NOT NULL DEFAULT 0;
CREATE TABLE eventorch.brief_intake_attempts (
 id UUID PRIMARY KEY,
 event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
 organization_id UUID NOT NULL,
 actor_id UUID NOT NULL,
 document_id UUID NOT NULL REFERENCES eventorch.brief_documents(id) ON DELETE CASCADE,
 idempotency_key UUID NOT NULL,
 source_hash VARCHAR(64) NOT NULL,
 expected_revision TEXT NOT NULL,
 status VARCHAR(32) NOT NULL,
 error_code VARCHAR(64),
 message TEXT,
 candidate_json TEXT,
 provider VARCHAR(64),
 model VARCHAR(128),
 prompt_version VARCHAR(32) NOT NULL DEFAULT 'brief-v2',
 schema_version VARCHAR(32) NOT NULL DEFAULT 'brief-v2',
 pipeline_version VARCHAR(32) NOT NULL DEFAULT 'brief-v2',
 lease_until TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(event_id, idempotency_key),
 CHECK(status IN ('RECEIVED','READING','ANALYZING','VALIDATING','READY_FOR_REVIEW','NEEDS_INPUT','FAILED_RETRYABLE','FAILED_FINAL','UNSUPPORTED','SUPERSEDED'))
);
CREATE INDEX brief_intake_queue ON eventorch.brief_intake_attempts(created_at) WHERE status = 'RECEIVED';
CREATE UNIQUE INDEX brief_intake_one_active ON eventorch.brief_intake_attempts(event_id) WHERE status IN ('RECEIVED','READING','ANALYZING','VALIDATING');
CREATE INDEX brief_intake_leases ON eventorch.brief_intake_attempts(lease_until) WHERE status IN ('READING','ANALYZING','VALIDATING');
CREATE INDEX brief_intake_event ON eventorch.brief_intake_attempts(event_id,created_at DESC);
ALTER TABLE eventorch.brief_documents ADD COLUMN text_ready BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE eventorch.brief_documents ADD COLUMN source_notes TEXT;
-- Constant defaults avoid rewriting legacy source rows. Files are read from stored bytes on explicit retry.

-- Reviewable replacements preserve the prior value until an explicit decision.
CREATE TABLE eventorch.brief_intake_changes (
 id UUID PRIMARY KEY,
 event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
 document_id UUID NOT NULL REFERENCES eventorch.brief_documents(id) ON DELETE CASCADE,
 field_path VARCHAR(128) NOT NULL,
 previous_json TEXT NOT NULL,
 proposed_json TEXT NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','ACCEPTED','RETAINED','SUPERSEDED')),
 decided_by UUID,
 decided_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX brief_intake_changes_open ON eventorch.brief_intake_changes(event_id) WHERE status='OPEN';
