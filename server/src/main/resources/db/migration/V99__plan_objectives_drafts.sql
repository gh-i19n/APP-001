CREATE TABLE plan_objectives_drafts (
    id                  UUID                     NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    plan_id             UUID                     NOT NULL REFERENCES corporate_event_plans (id),
    items_json          TEXT                     NOT NULL,
    generated_at        TIMESTAMPTZ              NOT NULL,
    applied_by          UUID,
    applied_at          TIMESTAMPTZ,
    dismissed_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ              NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ              NOT NULL DEFAULT now(),
    UNIQUE (plan_id)
);
