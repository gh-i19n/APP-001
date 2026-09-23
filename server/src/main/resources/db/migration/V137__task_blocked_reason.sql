-- Keep the reason attached to the collaboration task that is blocked.
-- Applied migrations remain immutable; this is the forward schema change.
ALTER TABLE eventorch.tasks
    ADD COLUMN IF NOT EXISTS blocked_reason TEXT;
