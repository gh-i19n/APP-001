CREATE TABLE eventorch.conversations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    context_type    VARCHAR(40) NOT NULL,
    context_id      UUID NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (organization_id, context_type, context_id)
);

CREATE INDEX idx_conversations_event
    ON eventorch.conversations (organization_id, event_id);

CREATE TABLE eventorch.work_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES eventorch.conversations(id) ON DELETE SET NULL,
    context_type    VARCHAR(40) NOT NULL,
    context_id      UUID NOT NULL,
    item_type       VARCHAR(40) NOT NULL,
    title           VARCHAR(500) NOT NULL,
    description     TEXT,
    status          VARCHAR(30) NOT NULL,
    priority        VARCHAR(20) NOT NULL,
    assigned_to     UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    reported_by     UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    due_date        DATE,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (organization_id, context_type, context_id)
);

CREATE INDEX idx_work_items_assignee
    ON eventorch.work_items (organization_id, event_id, assigned_to, status);

CREATE TABLE eventorch.comments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES eventorch.conversations(id) ON DELETE CASCADE,
    author_id       UUID NOT NULL REFERENCES eventorch.users(id),
    body            TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_comments_conversation
    ON eventorch.comments (organization_id, conversation_id, created_at);

CREATE TABLE eventorch.activity_entries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    activity_type   VARCHAR(60) NOT NULL,
    entity_type     VARCHAR(40) NOT NULL,
    entity_id       UUID NOT NULL,
    actor_id        UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    summary         VARCHAR(500) NOT NULL,
    details_json    TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_entries_event
    ON eventorch.activity_entries (organization_id, event_id, created_at DESC);

CREATE TABLE eventorch.user_notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES eventorch.organizations(id) ON DELETE CASCADE,
    event_id        UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    recipient_id    UUID NOT NULL REFERENCES eventorch.users(id) ON DELETE CASCADE,
    notification_type VARCHAR(60) NOT NULL,
    title           VARCHAR(255) NOT NULL,
    body            TEXT NOT NULL,
    entity_type     VARCHAR(40) NOT NULL,
    entity_id       UUID NOT NULL,
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_notifications_recipient
    ON eventorch.user_notifications (organization_id, recipient_id, read_at, created_at DESC);

INSERT INTO eventorch.conversations (
    id, organization_id, event_id, context_type, context_id, created_at, updated_at
)
SELECT
    gen_random_uuid(),
    event.organization_id,
    issue.event_id,
    'PLANNING_ISSUE',
    issue.id,
    issue.created_at,
    issue.updated_at
FROM eventorch.planning_issue issue
JOIN eventorch.events event ON event.id = issue.event_id
ON CONFLICT DO NOTHING;

INSERT INTO eventorch.work_items (
    id, organization_id, event_id, conversation_id, context_type, context_id,
    item_type, title, description, status, priority, assigned_to, reported_by,
    due_date, completed_at, created_at, updated_at
)
SELECT
    gen_random_uuid(),
    event.organization_id,
    issue.event_id,
    conversation.id,
    'PLANNING_ISSUE',
    issue.id,
    'CLARIFICATION',
    issue.question,
    issue.reason,
    issue.status,
    issue.severity,
    issue.assigned_to,
    issue.assigned_by,
    issue.due_date,
    issue.resolved_at,
    issue.created_at,
    issue.updated_at
FROM eventorch.planning_issue issue
JOIN eventorch.events event ON event.id = issue.event_id
JOIN eventorch.conversations conversation
  ON conversation.organization_id = event.organization_id
 AND conversation.context_type = 'PLANNING_ISSUE'
 AND conversation.context_id = issue.id
ON CONFLICT DO NOTHING;
