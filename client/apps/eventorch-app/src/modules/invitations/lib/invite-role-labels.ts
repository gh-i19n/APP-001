import type { EventRole } from "@/modules/events/types/corporate-planning";

/**
 * Invite-facing labels for the event roles that can be assigned to a team
 * member. Organization Admin is intentionally absent because it is managed at
 * organization scope, not from an event invitation.
 */
export const INVITE_ROLE_LABELS: Record<EventRole, string> = {
  LEAD_PLANNER: "Lead planner",
  DELIVERY_LEAD: "Delivery lead",
  COLLABORATOR: "Collaborator",
  REVIEWER: "Reviewer",
  OBSERVER: "Observer",
};

/**
 * Invite-time access tiers. Service owner remains available for teams that
 * assign service ownership during invitation; assignments still constrain the
 * resources the member can mutate.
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
    value: "DELIVERY_LEAD",
    label: INVITE_ROLE_LABELS.DELIVERY_LEAD,
    description: "Coordinates delivery across packages",
  },
  {
    value: "COLLABORATOR",
    label: INVITE_ROLE_LABELS.COLLABORATOR,
    description: "Contributes to assigned work and can comment",
  },
  {
    value: "REVIEWER",
    label: INVITE_ROLE_LABELS.REVIEWER,
    description: "Reviews and comments without changing authoritative work",
  },
  {
    value: "OBSERVER",
    label: INVITE_ROLE_LABELS.OBSERVER,
    description: "Read-only event visibility",
  },
];
