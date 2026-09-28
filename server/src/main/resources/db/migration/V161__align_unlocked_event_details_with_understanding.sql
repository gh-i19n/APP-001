-- Existing unlocked events may predate two-way synchronization. Bring their
-- scalar event details up to date from the current structured Understanding.
-- Keep historical confirmed snapshots and locked concepts unchanged.
WITH facts AS (
    SELECT DISTINCT ON (understanding.event_id) understanding.event_id,
           NULLIF(understanding.draft_json::jsonb #>> '{eventIdentity,eventName}', '') AS event_name,
           NULLIF(understanding.draft_json::jsonb #>> '{eventIdentity,hostOrganisation}', '') AS corporate_client,
           NULLIF(understanding.draft_json::jsonb #>> '{eventIdentity,timezone}', '') AS timezone,
           NULLIF(understanding.draft_json::jsonb #>> '{objectives,primaryObjective}', '') AS description,
           NULLIF(understanding.draft_json::jsonb #>> '{venueAndSpaces,venueName}', '') AS venue_name,
           NULLIF(understanding.draft_json::jsonb #>> '{venueAndSpaces,venueAddress}', '') AS venue_address,
           NULLIF(understanding.draft_json::jsonb #>> '{audience,onsitePlanningCount}', '') AS attendee_count,
           NULLIF(understanding.draft_json::jsonb #>> '{budget,total}', '') AS planning_budget,
           NULLIF(understanding.draft_json::jsonb #>> '{budget,currency}', '') AS planning_currency
    FROM eventorch.brief_understandings AS understanding
    ORDER BY understanding.event_id, understanding.updated_at DESC, understanding.id DESC
), valid_facts AS (
    SELECT facts.*,
           EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = facts.timezone) AS valid_timezone
    FROM facts
)
UPDATE eventorch.events AS event
SET name = CASE WHEN length(facts.event_name) BETWEEN 1 AND 255
                    THEN facts.event_name ELSE event.name END,
    corporate_client = CASE WHEN length(facts.corporate_client) <= 255
                            THEN facts.corporate_client ELSE event.corporate_client END,
    timezone = CASE WHEN facts.valid_timezone AND length(facts.timezone) <= 50
                    THEN facts.timezone ELSE event.timezone END,
    description = COALESCE(facts.description, event.description),
    venue_name = CASE WHEN length(facts.venue_name) <= 255
                      THEN facts.venue_name ELSE event.venue_name END,
    venue_address = COALESCE(facts.venue_address, event.venue_address),
    attendee_count = CASE WHEN facts.attendee_count ~ '^[1-9][0-9]{0,5}$'
                          THEN facts.attendee_count::integer ELSE event.attendee_count END,
    planning_budget = CASE WHEN facts.planning_budget ~ '^[0-9]{1,10}(\.[0-9]{1,2})?$'
                            THEN facts.planning_budget::numeric ELSE event.planning_budget END,
    planning_currency = CASE WHEN facts.planning_currency ~ '^[A-Z]{3}$'
                              THEN facts.planning_currency ELSE event.planning_currency END,
    updated_at = now()
FROM valid_facts AS facts
WHERE event.id = facts.event_id
  AND event.concept_locked_at IS NULL
  AND event.coordination_phase_status NOT IN ('ACTIVE', 'COMPLETED')
  AND event.event_day_phase_status NOT IN ('ACTIVE', 'COMPLETED')
  AND event.status IN ('DRAFT', 'PLANNING');
