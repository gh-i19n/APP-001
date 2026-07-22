ALTER TABLE eventorch.events
    ADD COLUMN IF NOT EXISTS lead_planner_id UUID;
