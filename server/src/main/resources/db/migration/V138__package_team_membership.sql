-- A package team is an operational boundary, not a collection of loose role
-- assignments. Preserve the existing history while giving each active person
-- one package authority and an explicit responsibility.
ALTER TABLE eventorch.package_assignments
    RENAME TO package_team_members;

ALTER TABLE eventorch.package_team_members
    RENAME COLUMN assignment_role TO authority_role;

ALTER TABLE eventorch.package_team_members
    ADD COLUMN responsibility TEXT;

UPDATE eventorch.package_team_members
SET responsibility = CASE authority_role
    WHEN 'ACCOUNTABLE' THEN 'Accountable for the package outcome'
    WHEN 'RESPONSIBLE' THEN 'Coordinates an agreed area of package delivery'
    WHEN 'CONTRIBUTOR' THEN 'Completes assigned package responsibilities'
    WHEN 'REVIEWER' THEN 'Reviews assigned package outputs or decisions'
    WHEN 'OBSERVER' THEN 'Observes package progress'
    ELSE 'Supports package delivery'
END
WHERE responsibility IS NULL;

ALTER TABLE eventorch.package_team_members
    ALTER COLUMN responsibility SET NOT NULL;

-- Older data may contain several active role rows for one person. Keep their
-- strongest authority active and close the duplicate rows before enforcing the
-- new one-membership rule.
WITH ranked_memberships AS (
    SELECT id,
           row_number() OVER (
               PARTITION BY delivery_package_id, team_member_id
               ORDER BY CASE authority_role
                   WHEN 'ACCOUNTABLE' THEN 1
                   WHEN 'RESPONSIBLE' THEN 2
                   WHEN 'CONTRIBUTOR' THEN 3
                   WHEN 'REVIEWER' THEN 4
                   WHEN 'OBSERVER' THEN 5
                   ELSE 6
               END,
               assigned_at,
               id
           ) AS authority_rank
    FROM eventorch.package_team_members
    WHERE active = TRUE
)
UPDATE eventorch.package_team_members member
SET active = FALSE,
    ended_at = COALESCE(member.ended_at, CURRENT_TIMESTAMP),
    updated_at = CURRENT_TIMESTAMP
FROM ranked_memberships ranked
WHERE member.id = ranked.id
  AND ranked.authority_rank > 1;

ALTER TABLE eventorch.package_team_members
    DROP CONSTRAINT uq_package_assignment;

CREATE UNIQUE INDEX uq_active_package_team_member
    ON eventorch.package_team_members(delivery_package_id, team_member_id)
    WHERE active = TRUE;

ALTER INDEX eventorch.uq_package_accountable_owner
    RENAME TO uq_package_accountable_member;

ALTER TABLE eventorch.package_team_members
    ADD CONSTRAINT uq_package_team_member_package
    UNIQUE (id, delivery_package_id);
