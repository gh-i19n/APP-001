"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type {
  AddTeamMemberPayload,
  EventRole,
  EventTeamMemberResponse,
  OrgType,
  TeamMemberLayer,
} from "../../types/corporate-planning";
import {
  useAddTeamMemberMutation,
  useEventTeamMembers,
  useRemoveTeamMemberMutation,
  useUpdateTeamMemberMutation,
} from "../../hooks/use-planner-event";
import { InviteTeamModal } from "@/modules/invitations/components/invite-team-modal";
import {
  useEventWorkspaceInvitations,
  useRevokeWorkspaceInviteMutation,
} from "@/modules/invitations/services/workspace-invitation.service";
import type { WorkspaceInvitationDetails } from "@/modules/invitations/services/workspace-invitation.service";
import { useOnboardingTeamMembers } from "@/modules/onboarding/services/onboarding.service";

const LAYER_LABELS: Record<TeamMemberLayer, string> = {
  GOVERNANCE: "Governance",
  PLANNING: "Planning & Orchestration",
  DELIVERY: "Service Delivery",
};

const LAYER_DESCRIPTION: Record<TeamMemberLayer, string> = {
  GOVERNANCE: "Client, sponsor, executive stakeholders",
  PLANNING: "Core planning team — workstream leads, coordinators",
  DELIVERY: "Vendors, suppliers, service owners",
};

const ORG_TYPE_LABELS: Record<OrgType, string> = {
  INTERNAL: "Internal",
  AGENCY: "Agency",
  VENDOR: "Vendor",
  FREELANCER: "Freelancer",
};

const EVENT_ROLE_LABELS: Record<EventRole, string> = {
  LEAD_PLANNER: "Lead Planner",
  WORKSTREAM_LEAD: "Workstream Lead",
  SERVICE_OWNER: "Service Owner",
  COLLABORATOR: "Collaborator",
};

const EVENT_ROLES: EventRole[] = [
  "LEAD_PLANNER",
  "WORKSTREAM_LEAD",
  "SERVICE_OWNER",
  "COLLABORATOR",
];

const ORG_TYPES: OrgType[] = ["INTERNAL", "AGENCY", "VENDOR", "FREELANCER"];
const LAYERS: TeamMemberLayer[] = ["GOVERNANCE", "PLANNING", "DELIVERY"];

interface MemberFormValues {
  name: string;
  email: string;
  role: string;
  orgType: OrgType;
  layer: TeamMemberLayer;
  eventRole: EventRole;
}

const EMPTY_FORM: MemberFormValues = {
  name: "",
  email: "",
  role: "",
  orgType: "INTERNAL",
  layer: "PLANNING",
  eventRole: "COLLABORATOR",
};

function MemberDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSave,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initial: MemberFormValues;
  readonly saving: boolean;
  readonly onSave: (values: MemberFormValues) => void;
}) {
  const [values, setValues] = useState<MemberFormValues>(initial);

  function set(patch: Partial<MemberFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  const isEdit = initial.name !== "";
  const canSave = values.name.trim().length > 0;

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit member" : "Add team member"}
      className="max-w-xl!"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => onSave(values)}
            disabled={!canSave || saving}
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add member"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-3.5 py-1">
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
            Name *
          </label>
          <Input
            value={values.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="Full name"
            className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
          />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
            Role
          </label>
          <Input
            value={values.role}
            onChange={(e) => set({ role: e.target.value })}
            placeholder="e.g. Venue Manager"
            className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
          />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
            Email
          </label>
          <Input
            type="email"
            value={values.email}
            onChange={(e) => set({ email: e.target.value })}
            placeholder="email@example.com"
            className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Layer
            </label>
            <Select
              value={values.layer}
              onValueChange={(v) => set({ layer: v as TeamMemberLayer })}
            >
              <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LAYERS.map((l) => (
                  <SelectItem key={l} value={l}>
                    {LAYER_LABELS[l]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Org type
            </label>
            <Select
              value={values.orgType}
              onValueChange={(v) => set({ orgType: v as OrgType })}
            >
              <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ORG_TYPES.map((o) => (
                  <SelectItem key={o} value={o}>
                    {ORG_TYPE_LABELS[o]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
            Access role
          </label>
          <Select
            value={values.eventRole}
            onValueChange={(v) => set({ eventRole: v as EventRole })}
          >
            <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVENT_ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {EVENT_ROLE_LABELS[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </AppDialog>
  );
}

function MemberRow({
  member,
  eventId,
}: {
  readonly member: EventTeamMemberResponse;
  readonly eventId: string;
}) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateTeamMemberMutation(eventId);
  const remove = useRemoveTeamMemberMutation(eventId);

  return (
    <>
      <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-paper sm:flex-nowrap sm:px-4 sm:py-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
          {member.initials}
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-ink truncate">
            {member.name}
          </div>
          {(member.role ?? member.email) ? (
            <div className="text-xs text-ink-4 truncate">
              {[member.role, member.email].filter(Boolean).join(" · ")}
            </div>
          ) : null}
        </div>
        <span className="text-xs text-ink-4 bg-paper-2 border border-rule rounded px-1.5 py-0.5 shrink-0">
          {EVENT_ROLE_LABELS[member.eventRole]}
        </span>
        <span className="text-xs text-ink-5 bg-paper-2 border border-rule rounded px-1.5 py-0.5 shrink-0">
          {ORG_TYPE_LABELS[member.orgType]}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Member actions"
              className="grid h-9 w-9 place-items-center rounded text-ink-4 transition-colors hover:bg-eo-card hover:text-ink sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Icon name="MoreHorizontal" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing(true)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(member.id)}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <MemberDialog
        open={editing}
        onOpenChange={(open) => {
          if (!open) setEditing(false);
        }}
        initial={{
          name: member.name,
          email: member.email ?? "",
          role: member.role ?? "",
          orgType: member.orgType,
          layer: member.layer,
          eventRole: member.eventRole,
        }}
        saving={update.isPending}
        onSave={(values) => {
          update.mutate(
            {
              memberId: member.id,
              name: values.name,
              email: values.email || null,
              role: values.role || null,
              orgType: values.orgType,
              layer: values.layer,
              eventRole: values.eventRole,
            },
            { onSuccess: () => setEditing(false) },
          );
        }}
      />
    </>
  );
}

function isPendingExpired(inv: WorkspaceInvitationDetails): boolean {
  return new Date(inv.expiresAt) < new Date();
}

function PendingInvitationRow({
  invitation,
  eventId,
}: {
  readonly invitation: WorkspaceInvitationDetails;
  readonly eventId: string;
}) {
  const revoke = useRevokeWorkspaceInviteMutation(eventId);
  const expired = isPendingExpired(invitation);
  const initials = (invitation.displayName ?? invitation.email)
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-paper sm:flex-nowrap sm:px-4 sm:py-2.5">
      <span className="grid place-items-center w-8 h-8 rounded-full bg-paper-2 border border-rule text-ink-4 text-xs font-semibold shrink-0">
        {initials}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-ink truncate">
          {invitation.displayName ?? invitation.email}
        </div>
        {invitation.displayName ? (
          <div className="text-xs text-ink-4 truncate">{invitation.email}</div>
        ) : null}
      </div>
      <span className="text-xs text-ink-4 bg-paper-2 border border-rule rounded px-1.5 py-0.5 shrink-0">
        {EVENT_ROLE_LABELS[invitation.eventRole]}
      </span>
      {expired ? (
        <span className="text-xs text-ink-5 bg-paper-2 border border-rule rounded px-1.5 py-0.5 shrink-0">
          Expired
        </span>
      ) : (
        <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 shrink-0">
          Pending
        </span>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Invitation actions"
            className="grid h-9 w-9 place-items-center rounded text-ink-4 transition-colors hover:bg-eo-card hover:text-ink sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <Icon name="MoreHorizontal" size={15} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            disabled={revoke.isPending}
            onClick={() => revoke.mutate(invitation.id)}
          >
            {revoke.isPending ? "Revoking…" : "Revoke invite"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function TeamRosterTab({ eventId }: { readonly eventId: string }) {
  const { data: members = [], isLoading } = useEventTeamMembers(eventId);
  const { data: pendingInvitations = [] } =
    useEventWorkspaceInvitations(eventId);
  const { data: orgMembers = [] } = useOnboardingTeamMembers();
  const [addOpen, setAddOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const add = useAddTeamMemberMutation(eventId);
  const orgMembersWithoutSelf = orgMembers.slice(1);
  const memberEmails = new Set(
    members.map((m) => m.email?.toLowerCase()).filter(Boolean),
  );
  const availableOrgMembers = orgMembersWithoutSelf.filter(
    (org) => !memberEmails.has(org.email.toLowerCase()),
  );

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end">
        <p className="flex-1 text-sm leading-relaxed text-ink-4">
          Team members assigned to this event. Planning layer members can be set
          as workstream leads and service owners.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button
            type="button"
            variant="outline"
            data-tour="invite-team"
            onClick={() => setInviteOpen(true)}
          >
            <Icon name="Send" size={14} className="mr-1.5" />
            Invite
          </Button>
          <Button
            type="button"
            variant="primaryOutline"
            onClick={() => setAddOpen(true)}
          >
            <Icon name="Plus" size={14} className="mr-1.5" />
            Add member
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="text-ink-4 text-sm py-8 text-center">Loading team…</div>
      ) : (
        <>
          {availableOrgMembers.length > 0 ? (
            <div className="mb-6">
              <div className="mb-2">
                <div className="text-xs font-semibold text-ink uppercase tracking-widest">
                  Organization directory
                </div>
                <div className="text-xs text-ink-4">
                  Members added during setup. Add them to this event to assign
                  workstreams and services.
                </div>
              </div>
              <div className="bg-eo-card border border-dashed border-accent/40 rounded-lg overflow-hidden divide-y divide-rule">
                {availableOrgMembers.map((org) => (
                  <div
                    key={org.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-ink">
                        {org.firstName} {org.lastName}
                      </div>
                      <div className="text-xs text-ink-4">{org.email}</div>
                    </div>
                    <Button
                      size="sm"
                      type="button"
                      variant="outline"
                      onClick={() =>
                        add.mutate({
                          name: `${org.firstName} ${org.lastName}`,
                          email: org.email,
                          role: null,
                          orgType: "INTERNAL",
                          layer: "PLANNING",
                          eventRole: "COLLABORATOR",
                        })
                      }
                      disabled={add.isPending}
                    >
                      Add to event
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {members.length === 0 && availableOrgMembers.length === 0 ? (
            <div className="bg-eo-card border border-rule rounded-lg p-8 text-center">
              <div className="text-ink-4 text-sm">
                No team members added yet.
              </div>
              <div className="text-ink-5 text-xs mt-1">
                Add members to assign workstream leads and service owners.
              </div>
            </div>
          ) : null}

          {members.length > 0 ? (
            <div className="grid gap-5">
              {LAYERS.map((layer) => {
                const layerMembers = members.filter(
                  (m: EventTeamMemberResponse) => m.layer === layer,
                );
                if (layerMembers.length === 0) return null;
                return (
                  <div key={layer}>
                    <div className="mb-2">
                      <div className="text-xs font-semibold text-ink uppercase tracking-widest">
                        {LAYER_LABELS[layer]}
                      </div>
                      <div className="text-xs text-ink-4">
                        {LAYER_DESCRIPTION[layer]}
                      </div>
                    </div>
                    <div className="bg-eo-card border border-rule rounded-lg overflow-hidden divide-y divide-rule">
                      {layerMembers.map((m: EventTeamMemberResponse) => (
                        <MemberRow key={m.id} member={m} eventId={eventId} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      )}

      {pendingInvitations.length > 0 ? (
        <div className="mt-6">
          <div className="mb-2">
            <div className="text-xs font-semibold text-ink uppercase tracking-widest flex items-center gap-2">
              <Icon name="Users" size={13} className="text-ink-4" />
              Pending invitations
              <span className="font-normal text-ink-5">
                ({pendingInvitations.length})
              </span>
            </div>
            <div className="text-xs text-ink-4">
              Awaiting acceptance — invited members will appear in the team
              roster once they join.
            </div>
          </div>
          <div className="bg-eo-card border border-rule rounded-lg overflow-hidden divide-y divide-rule">
            {pendingInvitations.map((inv) => (
              <PendingInvitationRow
                key={inv.id}
                invitation={inv}
                eventId={eventId}
              />
            ))}
          </div>
        </div>
      ) : null}

      <MemberDialog
        open={addOpen}
        onOpenChange={(open) => {
          if (!open) setAddOpen(false);
        }}
        initial={EMPTY_FORM}
        saving={add.isPending}
        onSave={(values) => {
          const payload: AddTeamMemberPayload = {
            name: values.name,
            email: values.email || null,
            role: values.role || null,
            orgType: values.orgType,
            layer: values.layer,
            eventRole: values.eventRole,
          };
          add.mutate(payload, { onSuccess: () => setAddOpen(false) });
        }}
      />

      <InviteTeamModal
        eventId={eventId}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
      />
    </div>
  );
}
