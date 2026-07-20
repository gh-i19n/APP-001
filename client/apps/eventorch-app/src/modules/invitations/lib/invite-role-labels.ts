import type { EventRole } from "@/modules/events/types/corporate-planning";

/**
 * Invite-facing labels for access tiers. WORKSTREAM_LEAD is presented as
 * "Editor" throughout the invite journey (modal, pending badge, accept page) —
 * the domain role name describes a contextual assignment the invitee does not
 * hold yet. SERVICE_OWNER is kept only so legacy invites render; it is not
 * offered as an invite-time choice.
 */
export const INVITE_ROLE_LABELS: Record<EventRole, string> = {
  LEAD_PLANNER: "Lead planner",
  WORKSTREAM_LEAD: "Editor",
  SERVICE_OWNER: "Service owner",
  COLLABORATOR: "Collaborator",
};

/**
 * Invite-time access tiers. SERVICE_OWNER is intentionally not offered here —
 * it is assigned contextually when someone becomes the owner of a specific
 * service, not picked blind at invite time.
 */
export const INVITE_ROLE_OPTIONS: ReadonlyArray<{
  value: EventRole;
  label: string;
  description: string;
}> = [
  {
    value: "LEAD_PLANNER",
    label: INVITE_ROLE_LABELS.LEAD_PLANNER,
    description: "Full control — approves the plan and manages the team",
  },
  {
    value: "WORKSTREAM_LEAD",
    label: INVITE_ROLE_LABELS.WORKSTREAM_LEAD,
    description: "Can build and edit the plan",
  },
  {
    value: "COLLABORATOR",
    label: INVITE_ROLE_LABELS.COLLABORATOR,
    description: "Can view and comment only",
  },
];
