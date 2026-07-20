-- Wire corporate_event_plans.analysis_id to the corresponding brief_analysis.
-- Also extract event_summary from generated_plan_json if present.
UPDATE eventorch.corporate_event_plans cep
SET
    analysis_id = ba.id,
    event_summary = CASE
        WHEN cep.generated_plan_json IS NOT NULL
        AND cep.generated_plan_json::jsonb ? 'eventSummary' THEN (
            cep.generated_plan_json::jsonb ->> 'eventSummary'
        )
        ELSE NULL
    END
FROM eventorch.brief_analyses ba
    JOIN eventorch.brief_documents bd ON bd.id = ba.document_id
WHERE
    bd.id = cep.brief_id
    AND cep.analysis_id IS NULL;