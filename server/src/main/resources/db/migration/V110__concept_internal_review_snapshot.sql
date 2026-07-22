-- Bind an internal Concept review to the exact immutable package the reviewer
-- considered. A later edit changes the current package fingerprint and makes
-- the review stale without deleting its audit history.

ALTER TABLE concept_internal_reviews
    ADD COLUMN snapshot_json TEXT,
    ADD COLUMN snapshot_hash VARCHAR(64);

CREATE INDEX idx_concept_internal_reviews_snapshot_hash
    ON concept_internal_reviews (event_id, snapshot_hash);
