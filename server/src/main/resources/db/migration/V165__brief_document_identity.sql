ALTER TABLE eventorch.brief_documents
    ADD COLUMN document_title TEXT;

ALTER TABLE eventorch.brief_intake_attempts
    ADD COLUMN identity_choice VARCHAR(16)
        CHECK (identity_choice IN ('SAME_BRIEF', 'REPLACEMENT'));
