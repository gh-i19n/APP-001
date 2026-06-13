CREATE TABLE big_idea_versions (
    id                  UUID                     NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    plan_id             UUID                     NOT NULL REFERENCES corporate_event_plans (id),
    version_number      INT                      NOT NULL,
    snapshot_json       TEXT                     NOT NULL,
    approved_by         UUID,
    approved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ              NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ              NOT NULL DEFAULT now(),
    UNIQUE (plan_id, version_number)
);

ALTER TABLE corporate_event_plans
    ADD COLUMN latest_big_idea_version_number      INT  NOT NULL DEFAULT 0,
    ADD COLUMN latest_approved_big_idea_version_id UUID REFERENCES big_idea_versions (id);
