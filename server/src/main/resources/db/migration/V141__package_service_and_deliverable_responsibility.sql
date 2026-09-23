-- Service coordination and deliverable ownership are package responsibilities,
-- so both records point to the membership that grants that responsibility.
ALTER TABLE eventorch.service_engagements
    ADD COLUMN coordinator_package_member_id UUID;

ALTER TABLE eventorch.package_deliverables
    ADD COLUMN owner_package_member_id UUID;

-- Preserve any valid historical deliverable owner by resolving the most recent
-- membership for that person in this package. Active membership wins when both
-- active and ended history exist.
UPDATE eventorch.package_deliverables deliverable
SET owner_package_member_id = (
    SELECT member.id AS package_member_id
    FROM eventorch.package_team_members member
    WHERE member.delivery_package_id = deliverable.delivery_package_id
      AND member.team_member_id = deliverable.owner_team_member_id
    ORDER BY member.active DESC, member.assigned_at DESC, member.id
    LIMIT 1
)
WHERE deliverable.owner_team_member_id IS NOT NULL;

ALTER TABLE eventorch.package_deliverables
    DROP COLUMN owner_team_member_id;

ALTER TABLE eventorch.service_engagements
    ADD CONSTRAINT fk_service_coordinator_package_member
    FOREIGN KEY (coordinator_package_member_id, delivery_package_id)
    REFERENCES eventorch.package_team_members(id, delivery_package_id)
    ON DELETE RESTRICT;

ALTER TABLE eventorch.package_deliverables
    ADD CONSTRAINT fk_deliverable_owner_package_member
    FOREIGN KEY (owner_package_member_id, delivery_package_id)
    REFERENCES eventorch.package_team_members(id, delivery_package_id)
    ON DELETE RESTRICT;

CREATE INDEX idx_service_engagements_coordinator_package_member
    ON eventorch.service_engagements(coordinator_package_member_id)
    WHERE coordinator_package_member_id IS NOT NULL;

CREATE INDEX idx_package_deliverables_owner_package_member
    ON eventorch.package_deliverables(owner_package_member_id)
    WHERE owner_package_member_id IS NOT NULL;
