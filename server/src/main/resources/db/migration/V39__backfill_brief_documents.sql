-- Migrate existing planning_briefs rows into brief_documents (version 1 per brief).
-- Rows without an event_id or organization_id are skipped (orphaned briefs).
INSERT INTO
    eventorch.brief_documents (
        id,
        event_id,
        organization_id,
        version_number,
        raw_text,
        source,
        created_by,
        created_at
    )
SELECT
    pb.id,
    pb.event_id,
    pb.organization_id,
    1,
    pb.raw_text,
    CASE
        WHEN pb.source_type IN ('PASTED', 'UPLOADED') THEN pb.source_type
        ELSE 'PASTED'
    END,
    pb.created_by,
    pb.created_at
FROM eventorch.planning_briefs pb
WHERE
    pb.event_id IS NOT NULL
    AND pb.organization_id IS NOT NULL
ON CONFLICT (event_id, version_number) DO NOTHING;