-- Package-task ownership points to the package membership that grants the
-- responsibility. The user id remains a derived delivery address for My Work
-- and notifications, not the authority source.
ALTER TABLE eventorch.tasks
    ADD COLUMN assigned_package_member_id UUID;

UPDATE eventorch.tasks task
SET assigned_package_member_id = package_member.id
FROM eventorch.event_team_members event_member
JOIN eventorch.package_team_members package_member
  ON package_member.team_member_id = event_member.id
 AND package_member.active = TRUE
WHERE task.context_type = 'DELIVERY_PACKAGE_TASK'
  AND task.assigned_to = event_member.user_id
  AND task.parent_context_id = package_member.delivery_package_id
  AND package_member.authority_role IN ('ACCOUNTABLE', 'RESPONSIBLE', 'CONTRIBUTOR');

-- Old assignments outside the package team cannot remain operational. Keep the
-- task and its history, but return it to the package as unassigned work rather
-- than silently preserving invalid ownership.
UPDATE eventorch.tasks
SET assigned_to = NULL
WHERE context_type = 'DELIVERY_PACKAGE_TASK'
  AND assigned_to IS NOT NULL
  AND assigned_package_member_id IS NULL;

ALTER TABLE eventorch.tasks
    ADD CONSTRAINT fk_package_task_member
    FOREIGN KEY (assigned_package_member_id, parent_context_id)
    REFERENCES eventorch.package_team_members(id, delivery_package_id)
    ON DELETE RESTRICT;

ALTER TABLE eventorch.tasks
    ADD CONSTRAINT ck_package_task_member_context
    CHECK (
        (context_type = 'DELIVERY_PACKAGE_TASK')
        OR assigned_package_member_id IS NULL
    );

CREATE INDEX idx_tasks_assigned_package_member
    ON eventorch.tasks(assigned_package_member_id)
    WHERE assigned_package_member_id IS NOT NULL;
