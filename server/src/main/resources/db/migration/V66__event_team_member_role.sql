ALTER TABLE eventorch.event_team_members
    ADD COLUMN event_role VARCHAR(30) NOT NULL DEFAULT 'COLLABORATOR';
