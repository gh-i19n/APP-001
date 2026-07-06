-- Add metadata needed by automatic planning issue patch application.

ALTER TABLE eventorch.plan_patch
    ADD COLUMN IF NOT EXISTS failure_reason TEXT;

ALTER TABLE eventorch.plan_patch
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
