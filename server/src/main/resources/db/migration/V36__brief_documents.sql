CREATE TABLE IF NOT EXISTS eventorch.brief_documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    version_number  INTEGER NOT NULL DEFAULT 1,
    raw_text        TEXT,
    source          VARCHAR(20) NOT NULL DEFAULT 'PASTED'
                    CHECK (source IN ('PASTED','UPLOADED')),
    created_by      UUID NOT NULL REFERENCES eventorch.users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT brief_documents_event_version_uq UNIQUE (event_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_brief_documents_event
    ON eventorch.brief_documents(event_id, version_number DESC);
