ALTER TABLE eventorch.plan_objectives
    ADD COLUMN IF NOT EXISTS target VARCHAR(200),
    ADD COLUMN IF NOT EXISTS measurement_method VARCHAR(200);
