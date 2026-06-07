CREATE TABLE IF NOT EXISTS eventorch.plan_objectives (
    id          UUID PRIMARY KEY,
    plan_id     UUID NOT NULL REFERENCES eventorch.corporate_event_plans(id) ON DELETE CASCADE,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    text        TEXT NOT NULL,
    metric      VARCHAR(100),
    priority    INTEGER NOT NULL DEFAULT 3,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_objectives_plan ON eventorch.plan_objectives(plan_id, sort_order);
