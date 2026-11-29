UPDATE eventorch.brief_understandings AS understanding
SET draft_json = jsonb_set(
        understanding.draft_json::jsonb,
        '{assumptions}',
        COALESCE(
            (
                SELECT jsonb_agg(item.value ORDER BY item.ordinality)
                FROM jsonb_array_elements(
                    CASE
                        WHEN jsonb_typeof(understanding.draft_json::jsonb -> 'assumptions') = 'array'
                            THEN understanding.draft_json::jsonb -> 'assumptions'
                        ELSE '[]'::jsonb
                    END
                ) WITH ORDINALITY AS item(value, ordinality)
                WHERE item.value ->> 'assumption' IS DISTINCT FROM 'Some extracted details need review.'
            ),
            '[]'::jsonb
        ),
        TRUE
    )::text,
    updated_at = now()
WHERE jsonb_typeof(understanding.draft_json::jsonb -> 'assumptions') = 'array'
  AND EXISTS (
      SELECT 1
      FROM jsonb_array_elements(
          CASE
              WHEN jsonb_typeof(understanding.draft_json::jsonb -> 'assumptions') = 'array'
                  THEN understanding.draft_json::jsonb -> 'assumptions'
              ELSE '[]'::jsonb
          END
      ) AS item(value)
      WHERE item.value ->> 'assumption' = 'Some extracted details need review.'
  );

DELETE FROM eventorch.planner_assumptions
WHERE assumption = 'Some extracted details need review.';
