CREATE TABLE event_documents (
    id              UUID          NOT NULL PRIMARY KEY,
    organization_id UUID          NOT NULL,
    event_id        UUID          NOT NULL,
    document_type   VARCHAR(30)   NOT NULL,
    filename        VARCHAR(255)  NOT NULL,
    content_type    VARCHAR(100)  NOT NULL,
    size_bytes      BIGINT        NOT NULL,
    storage_key     VARCHAR(500)  NOT NULL,
    uploaded_by     UUID          NOT NULL,
    created_at      TIMESTAMPTZ   NOT NULL,
    updated_at      TIMESTAMPTZ   NOT NULL
);

CREATE INDEX idx_event_documents_event_id ON event_documents(event_id);

ALTER TABLE brief_documents
    ADD COLUMN document_id UUID REFERENCES event_documents(id) ON DELETE SET NULL;
