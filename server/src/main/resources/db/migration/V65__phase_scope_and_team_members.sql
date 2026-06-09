-- V65: Update stale PhaseScope values and introduce event team members.
--
-- PhaseScope: COORDINATION and EXECUTION (ADR-007) are replaced by
-- PROMOTION, EVENT_DAY, POST_EVENT (ADR-012). All production rows use
-- PLANNING, so this update is a safety net only.
UPDATE eventorch.service_requirements
SET required_phase = 'PLANNING'
WHERE required_phase IN ('COORDINATION', 'EXECUTION');

-- Event team members: replaces the unstructured planningTeamJson blob on Event.
-- Each row represents one person on the event team, with their role, organisation
-- type, and which layer of the team they belong to (governance / planning / delivery).
CREATE TABLE eventorch.event_team_members (
    id             UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    event_id       UUID         NOT NULL REFERENCES eventorch.events(id) ON DELETE CASCADE,
    user_id        UUID,
    name           VARCHAR(255) NOT NULL,
    email          VARCHAR(255),
    role           VARCHAR(100),
    org_type       VARCHAR(20)  NOT NULL DEFAULT 'INTERNAL',
    layer          VARCHAR(20)  NOT NULL DEFAULT 'PLANNING',
    created_at     TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at     TIMESTAMP    NOT NULL DEFAULT now()
);

CREATE INDEX idx_event_team_members_event_id ON eventorch.event_team_members(event_id);
CREATE INDEX idx_event_team_members_user_id  ON eventorch.event_team_members(user_id);

-- Workstream lead: the planning team member who owns this workstream.
-- Replaces the ownerRole string with a real person reference.
ALTER TABLE eventorch.workstreams
    ADD COLUMN lead_team_member_id UUID REFERENCES eventorch.event_team_members(id) ON DELETE SET NULL;

-- Service assignment: the planning team member responsible for this service.
-- This is ADR-012's service.ownerId — binds a service to a team member.
ALTER TABLE eventorch.service_requirements
    ADD COLUMN assigned_team_member_id UUID REFERENCES eventorch.event_team_members(id) ON DELETE SET NULL;
