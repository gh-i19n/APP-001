CREATE TABLE eventorch.user_notification_preferences (
    id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                         UUID NOT NULL UNIQUE REFERENCES eventorch.users(id) ON DELETE CASCADE,
    notify_on_assignment            BOOLEAN NOT NULL DEFAULT TRUE,
    notify_on_escalation            BOOLEAN NOT NULL DEFAULT TRUE,
    notify_on_approaching_deadline  BOOLEAN NOT NULL DEFAULT TRUE,
    notify_on_overdue               BOOLEAN NOT NULL DEFAULT TRUE,
    deadline_warning_days           SMALLINT NOT NULL DEFAULT 2 CHECK (deadline_warning_days BETWEEN 1 AND 7),
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                      TIMESTAMPTZ NOT NULL DEFAULT now()
);
