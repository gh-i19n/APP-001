-- Unified New-event flow (UOB refactor phase 3): an explicit origin flag
-- replaces the fragile placeholder-name sniffing ("Drafting event…" /
-- "Planning brief intake") that BriefIngestionService used to decide whether
-- an event's fields were brief-derived (fill, don't conflict). Existing rows
-- default to false (manual/reconcile semantics).
ALTER TABLE eventorch.events
    ADD COLUMN IF NOT EXISTS created_from_brief BOOLEAN NOT NULL DEFAULT FALSE;
