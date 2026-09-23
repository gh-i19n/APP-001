-- Package collaboration must survive child-record changes and remain scoped to
-- the package whose delivery team can see it. Existing event collaboration is
-- retained; these nullable columns identify only package-owned conversations.
ALTER TABLE eventorch.conversations
    ADD COLUMN delivery_package_id UUID
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE;

ALTER TABLE eventorch.conversations
    ADD CONSTRAINT uq_conversation_package_identity
        UNIQUE (id, delivery_package_id);

ALTER TABLE eventorch.comments
    ADD COLUMN delivery_package_id UUID,
    ADD COLUMN reply_to_comment_id UUID
        REFERENCES eventorch.comments(id) ON DELETE SET NULL,
    ADD COLUMN edited_at TIMESTAMPTZ,
    ADD COLUMN deleted_at TIMESTAMPTZ,
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE eventorch.activity_entries
    ADD COLUMN delivery_package_id UUID
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE;

-- Package tasks already have a stable conversation. Connect those histories
-- before new package-level and child-record discussions are created.
UPDATE eventorch.conversations conversation
SET delivery_package_id = task.parent_context_id
FROM eventorch.tasks task
WHERE task.conversation_id = conversation.id
  AND task.parent_context_type = 'DELIVERY_PACKAGE'
  AND task.parent_context_id IS NOT NULL;

UPDATE eventorch.comments comment
SET delivery_package_id = conversation.delivery_package_id
FROM eventorch.conversations conversation
WHERE comment.conversation_id = conversation.id
  AND conversation.delivery_package_id IS NOT NULL;

-- Historic package activity used several child identities. Backfill every
-- relationship that can be proven without guessing from summary text.
UPDATE eventorch.activity_entries activity
SET delivery_package_id = package_item.id
FROM eventorch.delivery_packages package_item
WHERE activity.entity_id = package_item.id
  AND activity.event_id = package_item.event_id
  AND activity.delivery_package_id IS NULL;

UPDATE eventorch.activity_entries activity
SET delivery_package_id = engagement.delivery_package_id
FROM eventorch.service_engagements engagement
WHERE activity.entity_id = engagement.id
  AND activity.delivery_package_id IS NULL;

UPDATE eventorch.activity_entries activity
SET delivery_package_id = deliverable.delivery_package_id
FROM eventorch.package_deliverables deliverable
WHERE activity.entity_id = deliverable.id
  AND activity.delivery_package_id IS NULL;

UPDATE eventorch.activity_entries activity
SET delivery_package_id = task.parent_context_id
FROM eventorch.tasks task
WHERE activity.entity_id = task.context_id
  AND task.parent_context_type = 'DELIVERY_PACKAGE'
  AND activity.delivery_package_id IS NULL;

UPDATE eventorch.activity_entries activity
SET delivery_package_id = decision.delivery_package_id
FROM eventorch.package_decisions decision
WHERE activity.entity_id = decision.id
  AND activity.delivery_package_id IS NULL;

UPDATE eventorch.activity_entries activity
SET delivery_package_id = dependency.predecessor_package_id
FROM eventorch.package_dependencies dependency
WHERE activity.entity_id = dependency.id
  AND activity.delivery_package_id IS NULL;

ALTER TABLE eventorch.comments
    ADD CONSTRAINT fk_comment_package_conversation
        FOREIGN KEY (conversation_id, delivery_package_id)
        REFERENCES eventorch.conversations(id, delivery_package_id)
        ON DELETE CASCADE;

ALTER TABLE eventorch.comments
    ADD CONSTRAINT uq_comment_package_identity
        UNIQUE (id, delivery_package_id);

CREATE INDEX idx_conversations_package
    ON eventorch.conversations(delivery_package_id, context_type, context_id)
    WHERE delivery_package_id IS NOT NULL;

CREATE INDEX idx_comments_package
    ON eventorch.comments(delivery_package_id, created_at DESC)
    WHERE delivery_package_id IS NOT NULL;

CREATE INDEX idx_activity_entries_package
    ON eventorch.activity_entries(delivery_package_id, created_at DESC)
    WHERE delivery_package_id IS NOT NULL;

-- Mentions point to exact package memberships, not loose event users. The
-- duplicated package ID lets PostgreSQL reject cross-package mention payloads.
CREATE TABLE eventorch.package_comment_mentions (
    comment_id UUID NOT NULL,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    package_member_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (comment_id, package_member_id),
    CONSTRAINT fk_comment_mention_comment_package
        FOREIGN KEY (comment_id, delivery_package_id)
        REFERENCES eventorch.comments(id, delivery_package_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_comment_mention_package_member
        FOREIGN KEY (package_member_id, delivery_package_id)
        REFERENCES eventorch.package_team_members(id, delivery_package_id)
        ON DELETE CASCADE
);

CREATE INDEX idx_package_comment_mentions_member
    ON eventorch.package_comment_mentions(package_member_id, created_at DESC);
