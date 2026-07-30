-- Service ownership is represented by package assignments and provider
-- engagements, not by a broad event-level role. Existing event memberships
-- are preserved as ordinary collaborators; package assignments remain intact.
UPDATE eventorch.event_team_members
SET event_role = 'COLLABORATOR'
WHERE event_role = 'SERVICE_OWNER';

UPDATE eventorch.workspace_invitations
SET event_role = 'COLLABORATOR'
WHERE event_role = 'SERVICE_OWNER';
