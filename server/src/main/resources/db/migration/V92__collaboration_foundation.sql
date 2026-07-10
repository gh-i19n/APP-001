-- Wave 3.5 collaboration foundation.
--
-- 1. Optimistic-locking version columns on the collaborative aggregates
--    (event-lifecycle-workspace.md, "Concurrent Collaboration" #3). Existing
--    rows start at version 0.
-- 2. Work items become stage-aware: one WorkItem model spans the lifecycle
--    (a planning task, a run-of-show duty, and a closeout action are the
--    same kind of record). Existing synced items are backfilled onto their
--    home stage.

ALTER TABLE eventorch.service_requirements ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE eventorch.workstreams          ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE eventorch.risk_items           ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE eventorch.budget_lines         ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE eventorch.event_budgets        ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE eventorch.service_tasks        ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE eventorch.work_items           ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE eventorch.work_items ADD COLUMN IF NOT EXISTS stage VARCHAR(20);

UPDATE eventorch.work_items
SET stage = CASE
    WHEN item_type = 'CLARIFICATION' THEN 'CONCEPT'
    ELSE 'COORDINATION'
END
WHERE stage IS NULL;
