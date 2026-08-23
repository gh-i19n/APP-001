"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useCan } from "@/lib/session";

/**
 * Read-only reference for the two-level access model:
 *  - Organization roles grant org-wide claims (per organization).
 *  - Event roles grant per-event permissions (per event you're added to).
 * The "Your access" panel is live from the session; the matrices document the
 * fixed role → capability mapping the backend enforces.
 */

const ORG_ROLES = ["Admin", "Member"] as const;

interface Capability {
  readonly claim: string;
  readonly label: string;
  readonly grants: Readonly<Record<(typeof ORG_ROLES)[number], boolean>>;
}

const ORG_CAPABILITIES: readonly Capability[] = [
  {
    claim: "org.settings.manage",
    label: "Manage organization settings",
    grants: { Admin: true, Member: false },
  },
  {
    claim: "org.members.manage",
    label: "Add, remove & change members' roles",
    grants: { Admin: true, Member: false },
  },
  {
    claim: "org.members.view",
    label: "View members",
    grants: { Admin: true, Member: true },
  },
  {
    claim: "events.create",
    label: "Create events",
    grants: { Admin: true, Member: true },
  },
  {
    claim: "events.view_all",
    label: "See every event in the organization",
    grants: { Admin: true, Member: false },
  },
  {
    claim: "events.manage_all",
    label: "Full access to every event",
    grants: { Admin: true, Member: false },
  },
];

const EVENT_ROLES = [
  "Lead Planner",
  "Delivery Lead",
  "Collaborator",
  "Reviewer",
  "Observer",
] as const;

interface EventCapability {
  readonly permission: string;
  readonly label: string;
  readonly grants: Readonly<Record<(typeof EVENT_ROLES)[number], boolean>>;
}

const EVENT_CAPABILITIES: readonly EventCapability[] = [
  {
    permission: "APPROVE_PLAN",
    label: "Approve the plan (concept gate)",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": false,
      Collaborator: false,
      Reviewer: false,
      Observer: false,
    },
  },
  {
    permission: "MANAGE_TEAM",
    label: "Manage the event team",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": false,
      Collaborator: false,
      Reviewer: false,
      Observer: false,
    },
  },
  {
    permission: "EDIT_PLAN",
    label: "Edit the plan",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": false,
      Collaborator: false,
      Reviewer: false,
      Observer: false,
    },
  },
  {
    permission: "POST_TO_FEED",
    label: "Post to the event feed",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": true,
      Collaborator: false,
      Reviewer: false,
      Observer: false,
    },
  },
  {
    permission: "COMMENT",
    label: "Comment",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": true,
      Collaborator: true,
      Reviewer: true,
      Observer: false,
    },
  },
  {
    permission: "READ",
    label: "View",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": true,
      Collaborator: true,
      Reviewer: true,
      Observer: true,
    },
  },
];

interface AssignmentAccessRule {
  readonly area: string;
  readonly actor: string;
  readonly access: string;
  readonly condition: string;
}

/**
 * Explains the second authorization layer: a person may act on a record they
 * own or are assigned to without receiving broad event editing rights.
 */
const ASSIGNMENT_ACCESS_RULES: readonly AssignmentAccessRule[] = [
  {
    area: "Delivery package",
    actor: "Lead Planner",
    access: "Manage every package and delivery output",
    condition: "Event-wide portfolio authority",
  },
  {
    area: "Delivery package",
    actor: "Delivery Lead",
    access: "Manage delivery work across packages",
    condition: "Event-wide delivery authority",
  },
  {
    area: "Delivery package",
    actor: "Accountable / Responsible",
    access: "Manage the assigned package and its delivery work",
    condition: "Active assignment to that package",
  },
  {
    area: "Delivery package",
    actor: "Contributor",
    access: "Manage assigned delivery work",
    condition: "Active contributor assignment to that package",
  },
  {
    area: "Delivery package",
    actor: "Reviewer / Observer",
    access: "View only",
    condition: "Event read access; assignment does not grant mutation",
  },
  {
    area: "Service requirement",
    actor: "Assigned team member",
    access: "Manage assigned delivery; accept package output",
    condition: "Active assignment to that service requirement",
  },
  {
    area: "RFP / procurement",
    actor: "Package-authorized person",
    access: "The same package-scoped actions as the linked delivery package",
    condition: "RFP belongs to an accessible package",
  },
  {
    area: "Task",
    actor: "Assigned person",
    access: "Update the assigned task",
    condition: "The person is the task assignee",
  },
  {
    area: "Planning issue",
    actor: "Assigned person",
    access: "Resolve the assigned issue",
    condition: "The person has event comment access and is the assignee",
  },
  {
    area: "Concept review",
    actor: "Assigned reviewer",
    access: "Decide the review",
    condition: "The reviewer is assigned, active, and has event read access",
  },
];

const ORG_ROLE_LABEL: Record<string, string> = {
  ORG_ADMIN: "Admin",
  ORG_MEMBER: "Member",
};

/** Renders the compact allow/deny marker used in each permission matrix cell. */
function Cell({ granted }: { readonly granted: boolean }) {
  return granted ? (
    <Icon name="TickCircle" size={15} className="mx-auto block text-success" />
  ) : (
    <span className="mx-auto block text-center text-foreground-muted">—</span>
  );
}

/** Shows live organization access alongside the current event-role reference. */
export function RolesPermissionsView() {
  const { orgRole, claims } = useCan();
  const myRoleLabel = orgRole ? (ORG_ROLE_LABEL[orgRole] ?? orgRole) : "—";

  return (
    <div className="space-y-8">
      {/* Your access (live) */}
      <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            Your access in this organization
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-medium text-primary">
            <Icon name="Shield" size={12} />
            {myRoleLabel}
          </span>
        </div>
        <p className="mt-1 text-xs text-foreground-muted">
          Your role and capabilities apply to <strong>this</strong> organization
          only. In another organization you may have a different role.
        </p>
        {claims.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {claims.map((claim) => (
              <span
                key={claim}
                className="inline-flex items-center rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-xs text-foreground-muted"
              >
                {claim}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-foreground-muted">No claims resolved.</p>
        )}
      </section>

      {/* Organization roles matrix */}
      <section>
        <h2 className="mb-1 text-sm font-semibold text-foreground">
          Organization roles
        </h2>
        <p className="mb-3 text-xs text-foreground-muted">
          Set per member on the Collaborators page. Every organization keeps at
          least one Admin.
        </p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="px-4 py-2.5 text-left font-medium text-foreground-muted">
                  Capability
                </th>
                {ORG_ROLES.map((role) => (
                  <th
                    key={role}
                    className="w-28 px-3 py-2.5 text-center font-medium text-foreground-muted"
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ORG_CAPABILITIES.map((cap) => (
                <tr key={cap.claim} className="border-b border-border last:border-0">
                  <td className="px-4 py-2.5 text-foreground">
                    {cap.label}
                    <span className="ml-2 font-mono text-xs text-foreground-muted">
                      {cap.claim}
                    </span>
                  </td>
                  {ORG_ROLES.map((role) => (
                    <td key={role} className="px-3 py-2.5">
                      <Cell granted={cap.grants[role]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Event roles matrix */}
      <section>
        <h2 className="mb-1 text-sm font-semibold text-foreground">Event roles</h2>
        <p className="mb-3 text-xs text-foreground-muted">
          These are stable authority profiles, assigned on each event&rsquo;s
          People page. The planner&rsquo;s local title—such as Technical Producer
          or Workstream Lead—can be customised there without changing the
          authority rules. Package and service assignments further scope what
          collaborators can edit.
        </p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="px-4 py-2.5 text-left font-medium text-foreground-muted">
                  Permission
                </th>
                {EVENT_ROLES.map((role) => (
                  <th
                    key={role}
                    className="w-24 px-2 py-2.5 text-center text-xs font-medium text-foreground-muted"
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EVENT_CAPABILITIES.map((cap) => (
                <tr key={cap.permission} className="border-b border-border last:border-0">
                  <td className="px-4 py-2.5 text-foreground">
                    {cap.label}
                    <span className="ml-2 font-mono text-xs text-foreground-muted">
                      {cap.permission}
                    </span>
                  </td>
                  {EVENT_ROLES.map((role) => (
                    <td key={role} className="px-2 py-2.5">
                      <Cell granted={cap.grants[role]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Assignment-scoped access matrix */}
      <section>
        <h2 className="mb-1 text-sm font-semibold text-foreground">Assignment-scoped access</h2>
        <p className="mb-3 text-xs text-foreground-muted">
          These controls apply to a specific package, service, task, issue,
          or review. An assignment narrows access to that record; it does not
          grant broad event editing rights.
        </p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="px-4 py-2.5 text-left font-medium text-foreground-muted">Area</th>
                <th className="px-4 py-2.5 text-left font-medium text-foreground-muted">Actor / assignment</th>
                <th className="px-4 py-2.5 text-left font-medium text-foreground-muted">Access or action</th>
                <th className="px-4 py-2.5 text-left font-medium text-foreground-muted">Control condition</th>
              </tr>
            </thead>
            <tbody>
              {ASSIGNMENT_ACCESS_RULES.map((rule) => (
                <tr key={`${rule.area}-${rule.actor}`} className="border-b border-border last:border-0">
                  <td className="px-4 py-2.5 text-foreground">{rule.area}</td>
                  <td className="px-4 py-2.5 text-foreground">{rule.actor}</td>
                  <td className="px-4 py-2.5 text-foreground">{rule.access}</td>
                  <td className="px-4 py-2.5 text-foreground-muted">{rule.condition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
