-- Event-owned permission profiles. Organization roles remain in identity.
CREATE TABLE eventorch.event_custom_roles (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(500),
    scope VARCHAR(20) NOT NULL CHECK (scope IN ('EVENT', 'PACKAGE', 'SERVICE')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_event_custom_role_event UNIQUE (id, event_id)
);

CREATE UNIQUE INDEX uq_event_custom_role_active_name
    ON eventorch.event_custom_roles (event_id, lower(name)) WHERE active;

CREATE TABLE eventorch.event_custom_role_grants (
    role_id UUID NOT NULL REFERENCES eventorch.event_custom_roles(id) ON DELETE CASCADE,
    action VARCHAR(60) NOT NULL,
    PRIMARY KEY (role_id, action)
);

ALTER TABLE eventorch.event_team_members
    ADD CONSTRAINT uq_event_team_member_event UNIQUE (id, event_id);

CREATE TABLE eventorch.event_custom_role_assignments (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    role_id UUID NOT NULL,
    team_member_id UUID NOT NULL,
    resource_id UUID,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_event_role_assignment_role
        FOREIGN KEY (role_id, event_id)
        REFERENCES eventorch.event_custom_roles(id, event_id) ON DELETE CASCADE,
    CONSTRAINT fk_event_role_assignment_member
        FOREIGN KEY (team_member_id, event_id)
        REFERENCES eventorch.event_team_members(id, event_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX uq_event_custom_role_assignment
    ON eventorch.event_custom_role_assignments
    (role_id, team_member_id, coalesce(resource_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX idx_event_custom_role_assignments_member
    ON eventorch.event_custom_role_assignments(event_id, team_member_id);

CREATE TABLE eventorch.event_role_change_audits (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    actor_user_id UUID NOT NULL,
    role_id UUID NOT NULL,
    team_member_id UUID,
    resource_id UUID,
    action VARCHAR(30) NOT NULL,
    permission_snapshot VARCHAR(1000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_event_role_change_audits_event
    ON eventorch.event_role_change_audits(event_id, created_at DESC);

-- Preserve the operational grants of existing Delivery Leads in an explicit
-- event-scoped role, then retire the ambiguous built-in tier.
INSERT INTO eventorch.event_custom_roles
    (id, event_id, name, description, scope, active, created_at, updated_at)
SELECT gen_random_uuid(), event_id, 'Legacy delivery coordinator',
       'Preserved from the former Delivery Lead event role. Review and reassign this role.',
       'EVENT', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (
    SELECT event_id FROM eventorch.event_team_members WHERE event_role = 'DELIVERY_LEAD'
    UNION
    SELECT event_id FROM eventorch.workspace_invitations WHERE event_role = 'DELIVERY_LEAD'
) legacy_events;

INSERT INTO eventorch.event_custom_role_grants(role_id, action)
SELECT role.id, grants.action
FROM eventorch.event_custom_roles role
CROSS JOIN (VALUES
    ('VIEW_CONTROL_CENTRE'), ('POST_TO_FEED'), ('MANAGE_DEPENDENCIES'),
    ('MANAGE_RISKS'), ('MANAGE_PACKAGE_TEAM'), ('MANAGE_ASSIGNED_DELIVERY')
) grants(action)
WHERE role.name = 'Legacy delivery coordinator';

INSERT INTO eventorch.event_custom_role_assignments
    (id, event_id, role_id, team_member_id, resource_id, created_at, updated_at)
SELECT gen_random_uuid(), member.event_id, role.id, member.id, NULL,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM eventorch.event_team_members member
JOIN eventorch.event_custom_roles role ON role.event_id = member.event_id
WHERE member.event_role = 'DELIVERY_LEAD'
  AND role.name = 'Legacy delivery coordinator';

ALTER TABLE eventorch.workspace_invitations
    ADD COLUMN custom_role_id UUID REFERENCES eventorch.event_custom_roles(id) ON DELETE SET NULL;

UPDATE eventorch.workspace_invitations invitation
SET custom_role_id = role.id, event_role = 'COLLABORATOR'
FROM eventorch.event_custom_roles role
WHERE role.event_id = invitation.event_id
  AND role.name = 'Legacy delivery coordinator'
  AND invitation.event_role = 'DELIVERY_LEAD';

UPDATE eventorch.event_team_members
SET event_role = 'COLLABORATOR' WHERE event_role = 'DELIVERY_LEAD';
