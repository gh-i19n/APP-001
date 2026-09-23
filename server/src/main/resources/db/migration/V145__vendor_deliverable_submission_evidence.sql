-- Vendor submissions need a small, auditable evidence trail. The URL remains
-- optional because a provider may explain an in-person or already-uploaded
-- handover in the note instead.
ALTER TABLE eventorch.package_deliverables
    ADD COLUMN submission_evidence_url VARCHAR(2000),
    ADD COLUMN submission_note TEXT;
