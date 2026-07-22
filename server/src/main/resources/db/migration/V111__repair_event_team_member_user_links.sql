-- Repair roster rows created without a user_id even though the email belongs
-- to an active member of the event's organization.
UPDATE eventorch.event_team_members etm
SET
    user_id = matched.user_id,
    updated_at = now()
FROM (
    SELECT
        candidate.id AS team_member_id,
        usr.id AS user_id
    FROM eventorch.event_team_members candidate
    JOIN eventorch.events event_record
        ON event_record.id = candidate.event_id
    JOIN eventorch.users usr
        ON lower(usr.email) = lower(trim(candidate.email))
    JOIN eventorch.organization_memberships membership
        ON membership.user_id = usr.id
        AND membership.organization_id = event_record.organization_id
        AND membership.status = 'ACTIVE'
    WHERE candidate.user_id IS NULL
) matched
WHERE etm.id = matched.team_member_id;

-- Keep the oldest assignment when historical malformed rows resolve to the
-- same event/user pair, preserving references before removing duplicates.
CREATE TEMP TABLE event_team_member_duplicate_map ON COMMIT DROP AS
SELECT id AS duplicate_id, keeper_id
FROM (
    SELECT
        id,
        first_value(id) OVER (
            PARTITION BY event_id, user_id
            ORDER BY created_at ASC, id ASC
        ) AS keeper_id,
        row_number() OVER (
            PARTITION BY event_id, user_id
            ORDER BY created_at ASC, id ASC
        ) AS row_number
    FROM eventorch.event_team_members
    WHERE user_id IS NOT NULL
) ranked
WHERE row_number > 1;

UPDATE eventorch.workstreams workstream
SET lead_team_member_id = duplicate.keeper_id
FROM event_team_member_duplicate_map duplicate
WHERE workstream.lead_team_member_id = duplicate.duplicate_id;

UPDATE eventorch.service_requirements service_requirement
SET assigned_team_member_id = duplicate.keeper_id
FROM event_team_member_duplicate_map duplicate
WHERE service_requirement.assigned_team_member_id = duplicate.duplicate_id;

DELETE FROM eventorch.event_team_members team_member
USING event_team_member_duplicate_map duplicate
WHERE team_member.id = duplicate.duplicate_id;

CREATE UNIQUE INDEX uq_event_team_members_event_user
    ON eventorch.event_team_members (event_id, user_id)
    WHERE user_id IS NOT NULL;
