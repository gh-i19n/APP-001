CREATE TABLE IF NOT EXISTS eventorch.brief_versions (
    id              UUID PRIMARY KEY,
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    version_number  INTEGER NOT NULL,
    raw_text        TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by      UUID NOT NULL,
    CONSTRAINT brief_versions_event_version_unique UNIQUE (event_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_brief_versions_event ON eventorch.brief_versions(event_id, version_number DESC);
