import type { EventRole } from "@eventorch/api/contracts/corporate-planning";

/**
 * Invite-facing labels for the event roles that can be assigned to a team
 * member. Organization Admin is intentionally absent because it is managed at
 * organization scope, not from an event invitation.
 */
export const INVITE_ROLE_LABELS: Record<EventRole, string> = {
  LEAD_PLANNER: "Lead Planner",
  DELIVERY_LEAD: "Delivery Lead (legacy)",
  COLLABORATOR: "Collaborator",
  REVIEWER: "Reviewer",
  OBSERVER: "Observer",
};

/** Event-wide starting access. Package and service leads are assigned to records. */
export const INVITE_ROLE_OPTIONS: ReadonlyArray<{
  value: EventRole;
  label: string;
  description: string;
}> = [
  {
    value: "LEAD_PLANNER",
    label: INVITE_ROLE_LABELS.LEAD_PLANNER,
    description: "Owns event-wide decisions, plan approval, and the team",
  },
  {
    value: "COLLABORATOR",
    label: INVITE_ROLE_LABELS.COLLABORATOR,
    description: "Can comment and contribute to work they are assigned",
  },
  {
    value: "REVIEWER",
    label: INVITE_ROLE_LABELS.REVIEWER,
    description: "Can comment and review work they are assigned",
  },
  {
    value: "OBSERVER",
    label: INVITE_ROLE_LABELS.OBSERVER,
    description: "Can view the event without general editing access",
  },
];
