-- V107 created concept_internal_reviews.event_id referencing events(id)
-- without ON DELETE CASCADE — every other table referencing events(id) in
-- this schema cascades (brief_versions, brief_understanding_versions,
-- event_collaboration_core tables, etc.), so this was an oversight, not a
-- deliberate exception. Without it, deleting an event that ever went
-- through the Concept Approval internal-review step fails with a foreign
-- key violation (concept_internal_reviews_event_id_fkey).

ALTER TABLE concept_internal_reviews
    DROP CONSTRAINT concept_internal_reviews_event_id_fkey;

ALTER TABLE concept_internal_reviews
    ADD CONSTRAINT concept_internal_reviews_event_id_fkey
    FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE;
