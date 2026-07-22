CREATE TABLE eventorch.brief_understandings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL UNIQUE
        REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    event_id UUID NOT NULL
        REFERENCES eventorch.events(id) ON DELETE CASCADE,
    current_document_id UUID NOT NULL
        REFERENCES eventorch.brief_documents(id),
    status VARCHAR(30) NOT NULL,
    draft_json TEXT NOT NULL,
    latest_version_number INTEGER NOT NULL DEFAULT 0,
    latest_confirmed_version_id UUID,
    created_by UUID NOT NULL,
    confirmed_by UUID,
    confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE eventorch.brief_understanding_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    understanding_id UUID NOT NULL
        REFERENCES eventorch.brief_understandings(id) ON DELETE CASCADE,
    source_document_id UUID NOT NULL
        REFERENCES eventorch.brief_documents(id),
    version_number INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    confirmed_by UUID NOT NULL,
    confirmed_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_brief_understanding_version
        UNIQUE (understanding_id, version_number)
);

ALTER TABLE eventorch.brief_understandings
    ADD CONSTRAINT fk_brief_understanding_latest_version
    FOREIGN KEY (latest_confirmed_version_id)
    REFERENCES eventorch.brief_understanding_versions(id);

CREATE INDEX idx_brief_understandings_event_id
    ON eventorch.brief_understandings(event_id);

CREATE INDEX idx_brief_understanding_versions_understanding_id
    ON eventorch.brief_understanding_versions(understanding_id, version_number DESC);
