-- Concept baseline lock: once the client approves the event concept, its
-- artifacts (the Understanding of the Brief) become a controlled baseline that
-- cannot be edited in place. Set when an EVENT_PLAN approval is granted;
-- cleared by an explicit, audited "reopen for amendment" action that requires
-- re-approval before the concept is locked again. This closes the window where
-- a planner could silently change what the client already signed off on.

ALTER TABLE events
    ADD COLUMN concept_locked_at TIMESTAMPTZ;

-- Backfill: any event whose concept the client has already approved is, by
-- definition, an approved-and-locked baseline (reopen did not exist before
-- now, so no approved concept can have been reopened). Without this, the
-- import / stage-completion gates that now read concept_locked_at would treat
-- existing approved events as un-approved.
UPDATE events e
SET concept_locked_at = a.decided_at
FROM (
    SELECT event_id, MAX(decided_at) AS decided_at
    FROM approvals
    WHERE subject_type = 'EVENT_PLAN' AND status = 'APPROVED'
    GROUP BY event_id
) a
WHERE e.id = a.event_id;
