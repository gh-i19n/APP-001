-- V138 renamed the table while preserving its primary-key constraint. Give the
-- constraint the same package-team language used by the active domain model.
ALTER TABLE eventorch.package_team_members
    RENAME CONSTRAINT package_assignments_pkey TO package_team_members_pkey;
