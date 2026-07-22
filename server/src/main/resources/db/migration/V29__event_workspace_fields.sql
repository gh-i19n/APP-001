ALTER TABLE eventorch.events
    ADD COLUMN IF NOT EXISTS corporate_client VARCHAR(255),
    ADD COLUMN IF NOT EXISTS lead_planner_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS planning_team_json TEXT,
    ADD COLUMN IF NOT EXISTS planning_deadline DATE,
    ADD COLUMN IF NOT EXISTS planning_currency VARCHAR(3);
