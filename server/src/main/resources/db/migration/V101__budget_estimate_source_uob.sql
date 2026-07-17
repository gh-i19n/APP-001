-- Track which version of the Understanding of the Brief a budget estimate was
-- generated from, so the UI can flag the estimate as out of date once the brief
-- (location, attendance, scope, …) changes after generation. Nullable: existing
-- estimates predate the column and are treated as not-stale until regenerated.

ALTER TABLE budget_estimates
    ADD COLUMN source_uob_updated_at TIMESTAMPTZ;
