ALTER TABLE eventorch.events ALTER COLUMN timezone DROP NOT NULL;
ALTER TABLE eventorch.events ALTER COLUMN timezone DROP DEFAULT;

-- Older brief-created events received UTC from the event default even when
-- their Understanding had no timezone. Keep UTC where the source captured it.
UPDATE eventorch.events AS event
SET timezone = NULL
WHERE event.created_from_brief = TRUE
  AND event.timezone = 'UTC'
  AND NOT EXISTS (
      SELECT 1
      FROM eventorch.brief_understandings AS understanding
      WHERE understanding.event_id = event.id
        AND COALESCE(
            NULLIF(understanding.draft_json::jsonb #>> '{eventIdentity,timezone}', ''),
            ''
        ) <> ''
  );
