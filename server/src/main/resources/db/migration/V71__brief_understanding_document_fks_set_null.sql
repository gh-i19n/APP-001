-- Allow event deletion by ensuring brief-document FKs from
-- understandings and their versions don't block the cascade.
-- Both tables hold their own snapshot JSON, so SET NULL when the
-- source document is deleted is safe provenance-preserving behavior.

ALTER TABLE eventorch.brief_understanding_versions
    DROP CONSTRAINT brief_understanding_versions_source_document_id_fkey;

ALTER TABLE eventorch.brief_understanding_versions
    ALTER COLUMN source_document_id DROP NOT NULL;

ALTER TABLE eventorch.brief_understanding_versions
    ADD CONSTRAINT brief_understanding_versions_source_document_id_fkey
    FOREIGN KEY (source_document_id) REFERENCES eventorch.brief_documents(id)
    ON DELETE SET NULL;

ALTER TABLE eventorch.brief_understandings
    DROP CONSTRAINT brief_understandings_current_document_id_fkey;

ALTER TABLE eventorch.brief_understandings
    ALTER COLUMN current_document_id DROP NOT NULL;

ALTER TABLE eventorch.brief_understandings
    ADD CONSTRAINT brief_understandings_current_document_id_fkey
    FOREIGN KEY (current_document_id) REFERENCES eventorch.brief_documents(id)
    ON DELETE SET NULL;
