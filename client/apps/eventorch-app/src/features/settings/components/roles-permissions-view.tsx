"use client";

import {
  useCan } from "@/infrastructure/session/index";
import { Icon } from "@eventorch/icons";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import Link from "next/link";

const ORG_CAPABILITIES = [
  {
    claim: "org.settings.manage",
    label: "Manage organization settings",
    admin: true,
    member: false,
  },
  {
    claim: "org.members.manage",
    label: "Manage organization members",
    admin: true,
    member: false,
  },
  {
    claim: "org.members.view",
    label: "View organization members",
    admin: true,
    member: true,
  },
  { claim: "events.create", label: "Create events", admin: true, member: true },
  {
    claim: "events.view_all",
    label: "See all events",
    admin: true,
    member: false,
  },
  {
    claim: "events.manage_all",
    label: "Manage all events",
    admin: true,
    member: false,
  },
] as const;

const EVENT_ROLES = [
  {
    name: "Lead Planner",
    scope: "Whole event",
    responsibility:
      "Owns the event plan and team, approves the plan, and makes final event and supplier decisions.",
  },
  {
    name: "Package Lead",
    scope: "Assigned package",
    responsibility:
      "Leads one package, its team and delivery work, including provider needs in that package.",
  },
  {
    name: "Service Lead",
    scope: "Assigned service",
    responsibility:
      "Coordinates sourcing and delivery for one provider service.",
  },
  {
    name: "Collaborator",
    scope: "Event access and assigned work",
    responsibility:
      "Contributes to work they are assigned and can comment on event work.",
  },
  {
    name: "Reviewer",
    scope: "Assigned reviews",
    responsibility: "Reviews the work or outputs they are assigned to review.",
  },
  {
    name: "Observer",
    scope: "Event access",
    responsibility: "Can view the event without general editing access.",
  },
] as const;

const EVENT_ACCESS = [
  {
    action: "Approve the event plan or supplier award",
    access: "Lead Planner",
  },
  { action: "Manage the event team and roles", access: "Lead Planner" },
  {
    action: "Open the Control Centre",
    access: "Lead Planner, or an event-wide custom role with this permission",
  },
  {
    action: "Manage package work",
    access:
      "Lead Planner, assigned Package Lead or Responsible team member, or a custom role for that package",
  },
  {
    action: "Manage provider sourcing",
    access:
      "Lead Planner, assigned Package Lead or Service Lead, or a custom role for that package or service",
  },
  {
    action: "Accept a package output",
    access:
      "Lead Planner, assigned package reviewer, or a custom role for that package",
  },
] as const;

export function RolesPermissionsView() {
  const { orgRole } = useCan();
  const organizationRole =
    orgRole === "ORG_ADMIN"
      ? "Admin"
      : orgRole === "ORG_MEMBER"
        ? "Member"
        : "Unknown";

  return (
    <div className="space-y-10">
      <nav
        aria-label="Role categories"
        className="flex flex-wrap gap-2 text-sm"
      >
        <a
          className="rounded-md border border-border bg-surface px-3 py-2 font-medium text-foreground hover:bg-surface-subtle"
          href="#organization-roles"
        >
          Organization roles
        </a>
        <a
          className="rounded-md border border-border bg-surface px-3 py-2 font-medium text-foreground hover:bg-surface-subtle"
          href="#event-roles"
        >
          Event roles
        </a>
      </nav>

      <section
        id="organization-roles"
        aria-labelledby="organization-roles-title"
        className="scroll-mt-6 space-y-5"
      >
        <div>
          <h2
            id="organization-roles-title"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <Icon name="Shield" size={18} /> Organization roles
          </h2>
          <p className="mt-1 text-sm text-foreground-muted">
            Organization roles control organization settings, membership and
            access across events. Your role is{" "}
            <strong className="font-medium text-foreground">
              {organizationRole}
            </strong>
            .
          </p>
        </div>

        <RecordTable
          aria-label="Organization permissions"
          className="min-w-[520px]"
        >
          <RecordTableHeader>
            <tr>
              <RecordTableHeading>Permission</RecordTableHeading>
              <RecordTableHeading className="w-28 text-center">
                Admin
              </RecordTableHeading>
              <RecordTableHeading className="w-28 text-center">
                Member
              </RecordTableHeading>
            </tr>
          </RecordTableHeader>
          <tbody>
            {ORG_CAPABILITIES.map((item) => (
              <tr key={item.claim}>
                <RecordTableCell>{item.label}</RecordTableCell>
                <RecordTableCell className="text-center">
                  {item.admin ? "Yes" : "—"}
                </RecordTableCell>
                <RecordTableCell className="text-center">
                  {item.member ? "Yes" : "—"}
                </RecordTableCell>
              </tr>
            ))}
          </tbody>
        </RecordTable>
      </section>

      <section
        id="event-roles"
        aria-labelledby="event-roles-title"
        className="scroll-mt-6 space-y-5"
      >
        <div>
          <h2
            id="event-roles-title"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <Icon name="People" size={18} /> Event roles
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-foreground-muted">
            These roles apply within an individual event. Package and service
            responsibilities only apply to the work someone is assigned. A
            person can hold more than one responsibility.
          </p>
        </div>

        <RecordTable
          aria-label="Standard event roles"
          className="min-w-[700px]"
        >
          <RecordTableHeader>
            <tr>
              <RecordTableHeading className="w-40">Role</RecordTableHeading>
              <RecordTableHeading className="w-48">
                Applies to
              </RecordTableHeading>
              <RecordTableHeading>What they do</RecordTableHeading>
            </tr>
          </RecordTableHeader>
          <tbody>
            {EVENT_ROLES.map((role) => (
              <tr key={role.name}>
                <RecordTableCell className="font-medium">
                  {role.name}
                </RecordTableCell>
                <RecordTableCell className="text-foreground-muted">
                  {role.scope}
                </RecordTableCell>
                <RecordTableCell>{role.responsibility}</RecordTableCell>
              </tr>
            ))}
          </tbody>
        </RecordTable>

        <div>
          <h3 className="text-sm font-semibold">Key permissions</h3>
          <p className="mt-1 text-sm text-foreground-muted">
            Access to a package or service depends on the person’s assignment to
            that specific work.
          </p>
        </div>
        <RecordTable
          aria-label="Key event permissions"
          className="min-w-[700px]"
        >
          <RecordTableHeader>
            <tr>
              <RecordTableHeading className="w-72">Action</RecordTableHeading>
              <RecordTableHeading>Who can do it</RecordTableHeading>
            </tr>
          </RecordTableHeader>
          <tbody>
            {EVENT_ACCESS.map((item) => (
              <tr key={item.action}>
                <RecordTableCell className="font-medium">
                  {item.action}
                </RecordTableCell>
                <RecordTableCell>{item.access}</RecordTableCell>
              </tr>
            ))}
          </tbody>
        </RecordTable>
        <p className="text-xs text-foreground-muted">
          An organization Admin with “Manage all events” can also act across
          events, even without an event role.
        </p>

        <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <h3 className="text-sm font-semibold">Roles for a specific event</h3>
          <p className="mt-1 max-w-3xl text-sm text-foreground-muted">
            Open an event’s People page to set base access. Its Lead Planner can
            manage custom roles there. Assign Package Leads in their packages
            and Service Leads in their services. Custom roles can apply to the
            whole event, one package, or one service. They cannot grant plan
            approval, supplier awards, or role administration.
          </p>
          <Link
            className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-subtle"
            href="/events"
          >
            <Icon name="People" size={16} /> Choose an event
          </Link>
        </div>
      </section>
    </div>
  );
}
