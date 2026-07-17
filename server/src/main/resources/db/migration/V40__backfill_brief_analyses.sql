-- Create one brief_analysis per corporate_event_plan that has a matching brief_document.
-- Uses the plan's normalized_schema_json as normalization_json, and a stub classification_json
-- reconstructed from plan columns.
INSERT INTO
    eventorch.brief_analyses (
        id,
        document_id,
        pipeline_version,
        status,
        classification_json,
        normalization_json,
        started_at,
        completed_at,
        created_at
    )
SELECT
    gen_random_uuid (),
    bd.id,
    'v1',
    'COMPLETE',
    json_build_object(
        'category',
        cep.category,
        'primarySubtype',
        cep.primary_subtype,
        'secondarySubtypes',
        cep.secondary_subtypes::text,
        'confidence',
        cep.classification_confidence,
        'reason',
        cep.classification_reason,
        'isCorporateEvent',
        true,
        'rejectionMessage',
        null
    )::text,
    cep.normalized_schema_json,
    cep.created_at,
    cep.updated_at,
    cep.created_at
FROM eventorch.corporate_event_plans cep
    JOIN eventorch.brief_documents bd ON bd.id = cep.brief_id
WHERE
    cep.normalized_schema_json IS NOT NULL;