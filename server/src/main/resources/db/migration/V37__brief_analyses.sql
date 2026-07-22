CREATE TABLE IF NOT EXISTS eventorch.brief_analyses (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id          UUID NOT NULL REFERENCES eventorch.brief_documents(id) ON DELETE CASCADE,
    pipeline_version     VARCHAR(20) NOT NULL DEFAULT 'v1',
    status               VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                         CHECK (status IN ('PENDING','RUNNING','COMPLETE','FAILED')),
    classification_json  TEXT,
    normalization_json   TEXT,
    assumptions_json     TEXT,
    missing_fields_json  TEXT,
    started_at           TIMESTAMPTZ,
    completed_at         TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_brief_analyses_document
    ON eventorch.brief_analyses(document_id);
