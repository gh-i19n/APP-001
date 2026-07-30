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
  "Organization Admin",
  "Lead Planner",
  "Delivery Lead",
  "Service Owner",
  "Collaborator",
  "Reviewer",
  "Observer",
] as const;

interface EventCapability {
  readonly label: string;
  readonly grants: Readonly<Record<(typeof EVENT_ROLES)[number], boolean>>;
}

const EVENT_CAPABILITIES: readonly EventCapability[] = [
  {
    label: "Approve the plan (concept gate)",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": false,
      "Service Owner": false,
      Collaborator: false,
      Reviewer: false,
      Observer: false,
      "Organization Admin": true,
    },
  },
  {
    label: "Manage the event team",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": false,
      "Service Owner": false,
      Collaborator: false,
      Reviewer: false,
      Observer: false,
      "Organization Admin": true,
    },
  },
  {
    label: "Edit the plan",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": true,
      "Service Owner": true,
      Collaborator: false,
      Reviewer: false,
      Observer: false,
      "Organization Admin": true,
    },
  },
  {
    label: "Comment",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": true,
      "Service Owner": true,
      Collaborator: true,
      Reviewer: true,
      Observer: false,
      "Organization Admin": true,
    },
  },
  {
    label: "View",
    grants: {
      "Lead Planner": true,
      "Delivery Lead": true,
      "Service Owner": true,
      Collaborator: true,
      Reviewer: true,
      Observer: true,
      "Organization Admin": true,
    },
  },
];

const ORG_ROLE_LABEL: Record<string, string> = {
  ORG_ADMIN: "Admin",
  ORG_MEMBER: "Member",
};

function Cell({ granted }: { readonly granted: boolean }) {
  return granted ? (
    <Icon name="Check" size={15} className="mx-auto block text-success" />
  ) : (
    <span className="mx-auto block text-center text-ink-5">—</span>
  );
}

export function RolesPermissionsView() {
  const { orgRole, claims } = useCan();
  const myRoleLabel = orgRole ? (ORG_ROLE_LABEL[orgRole] ?? orgRole) : "—";

  return (
    <div className="space-y-8">
      {/* Your access (live) */}
      <section className="rounded-lg border border-rule bg-eo-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">
            Your access in this organization
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-tint px-2.5 py-0.5 text-xs font-medium text-accent-ink">
            <Icon name="Shield" size={12} />
            {myRoleLabel}
          </span>
        </div>
        <p className="mt-1 text-xs text-ink-4">
          Your role and capabilities apply to <strong>this</strong> organization
          only. In another organization you may have a different role.
        </p>
        {claims.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {claims.map((claim) => (
              <span
                key={claim}
                className="inline-flex items-center rounded-md border border-rule bg-paper px-2 py-0.5 font-mono text-xs text-ink-4"
              >
                {claim}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-ink-5">No claims resolved.</p>
        )}
      </section>

      {/* Organization roles matrix */}
      <section>
        <h2 className="mb-1 text-sm font-semibold text-ink">
          Organization roles
        </h2>
        <p className="mb-3 text-xs text-ink-4">
          Set per member on the Collaborators page. Every organization keeps at
          least one Admin.
        </p>
        <div className="overflow-x-auto rounded-lg border border-rule">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule bg-paper">
                <th className="px-4 py-2.5 text-left font-medium text-ink-4">
                  Capability
                </th>
                {ORG_ROLES.map((role) => (
                  <th
                    key={role}
                    className="w-28 px-3 py-2.5 text-center font-medium text-ink-4"
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ORG_CAPABILITIES.map((cap) => (
                <tr key={cap.claim} className="border-b border-rule last:border-0">
                  <td className="px-4 py-2.5 text-ink">
                    {cap.label}
                    <span className="ml-2 font-mono text-xs text-ink-5">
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
        <h2 className="mb-1 text-sm font-semibold text-ink">Event roles</h2>
        <p className="mb-3 text-xs text-ink-4">
          Event roles are assigned on each event&rsquo;s People page. Organization
          Admin is shown here for effective access but is managed only in
          organization settings; it is not an event-team assignment.
        </p>
        <div className="overflow-x-auto rounded-lg border border-rule">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-rule bg-paper">
                <th className="px-4 py-2.5 text-left font-medium text-ink-4">
                  Capability
                </th>
                {EVENT_ROLES.map((role) => (
                  <th
                    key={role}
                    className="w-24 px-2 py-2.5 text-center text-xs font-medium text-ink-4"
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EVENT_CAPABILITIES.map((cap) => (
                <tr key={cap.label} className="border-b border-rule last:border-0">
                  <td className="px-4 py-2.5 text-ink">{cap.label}</td>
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
    </div>
  );
}
