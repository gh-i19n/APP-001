"use client";

import { useState } from "react";
import { MainButton } from "@eventorch/ui/lib/button";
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
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useSession } from "@/lib/session";
import type {
  EventRole,
  EventTeamMemberResponse,
} from "../../types/corporate-planning";
import {
  useAddTeamMemberMutation,
  useEventTeamMembers,
  useOrganizationMembers,
  useRemoveTeamMemberMutation,
  useUpdateTeamMemberMutation,
  useEventAuthorization,
} from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";
import { InviteTeamModal } from "@/modules/invitations/components/invite-team-modal";
import {
  INVITE_ROLE_LABELS,
  INVITE_ROLE_OPTIONS,
} from "@/modules/invitations/lib/invite-role-labels";
import {
  useEventWorkspaceInvitations,
  useRevokeWorkspaceInviteMutation,
} from "@/modules/invitations/services/workspace-invitation.service";
import type { WorkspaceInvitationDetails } from "@/modules/invitations/services/workspace-invitation.service";

interface MemberFormValues {
  name: string;
  email: string;
  role: string;
  eventRole: EventRole;
}

function MemberDialog({
  open,
  onOpenChange,
  initial,
  hasAccount,
  saving,
  onSave,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initial: MemberFormValues;
  readonly hasAccount: boolean;
  readonly saving: boolean;
  readonly onSave: (values: MemberFormValues) => void;
}) {
  const [values, setValues] = useState<MemberFormValues>(initial);

  function set(patch: Partial<MemberFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  const canSave = values.name.trim().length > 0;

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={hasAccount ? "Edit invited planner" : "Edit member"}
      className="max-w-xl!"
      footer={
        <div className="flex justify-end gap-2">
          <MainButton
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            isDisabled={saving}
          >
            Cancel
          </MainButton>
          <MainButton
            type="button"
            onClick={() => onSave(values)}
            isDisabled={!canSave || saving}
          >
            {saving ? "Saving…" : "Save changes"}
          </MainButton>
        </div>
      }
    >
      <div className="grid gap-3.5 py-1">
        {hasAccount ? (
          <div className="grid gap-1.5 rounded-md border border-border bg-surface-subtle px-3 py-2.5">
            <div className="text-sm font-medium text-foreground">{values.name}</div>
            <div className="text-xs text-foreground-muted">
              {values.email || "No email on file"}
            </div>
            <div className="text-xs text-foreground-muted">
              Name and email come from their Eventorch account and can&rsquo;t
              be edited here.
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-1.5">
              <label className="text-xs font-medium text-foreground-muted">
                Name *
              </label>
              <Input
                value={values.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="Full name"
                className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
              />
            </div>
            <div className="grid gap-1.5">
              <label className="text-xs font-medium text-foreground-muted">
                Email
              </label>
              <Input
                type="email"
                value={values.email}
                onChange={(e) => set({ email: e.target.value })}
                placeholder="email@example.com"
                className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
              />
            </div>
          </>
        )}
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-foreground-muted">
            Role name or title
          </label>
          <Input
            value={values.role}
            onChange={(e) => set({ role: e.target.value })}
            placeholder="e.g. Technical Producer"
            className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
          />
          <p className="text-xs leading-relaxed text-foreground-muted">
            This is the team&rsquo;s language. The access role below controls
            what this person is allowed to do.
          </p>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-foreground-muted">
            Access role
          </label>
          <Select
            value={values.eventRole}
            onValueChange={(v) => set({ eventRole: v as EventRole })}
          >
            <SelectTrigger className="w-full bg-surface border-border text-foreground">
              <SelectValue>{INVITE_ROLE_LABELS[values.eventRole]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {INVITE_ROLE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <div className="flex flex-col items-start gap-0.5">
                    <span className="text-sm text-foreground">{option.label}</span>
                    <span className="text-xs text-foreground-muted">
                      {option.description}
                    </span>
                  </div>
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
  canManageTeam,
}: {
  readonly member: EventTeamMemberResponse;
  readonly eventId: string;
  readonly canManageTeam: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateTeamMemberMutation(eventId);
  const remove = useRemoveTeamMemberMutation(eventId);

  return (
    <>
      <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-surface sm:flex-nowrap sm:px-4 sm:py-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-primary-subtle border border-border text-primary text-xs font-semibold shrink-0">
          {member.initials}
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-foreground truncate">
            {member.name}
          </div>
          {(member.role ?? member.email) ? (
            <div className="text-xs text-foreground-muted truncate">
              {[member.role, member.email].filter(Boolean).join(" · ")}
            </div>
          ) : null}
        </div>
        <span className="text-xs text-foreground-muted bg-surface-subtle border border-border rounded px-1.5 py-0.5 shrink-0">
          {INVITE_ROLE_LABELS[member.eventRole]}
        </span>
        {canManageTeam ? <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Member actions"
              className="grid h-9 w-9 place-items-center rounded text-foreground-muted transition-colors hover:bg-surface hover:text-foreground sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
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
              className="text-danger focus:text-danger"
              disabled={remove.isPending}
              onClick={() => remove.mutate(member.id)}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu> : null}
      </div>

      {canManageTeam ? <MemberDialog
        open={editing}
        onOpenChange={(open) => {
          if (!open) setEditing(false);
        }}
        initial={{
          name: member.name,
          email: member.email ?? "",
          role: member.role ?? "",
          eventRole: member.eventRole,
        }}
        hasAccount={member.userId != null}
        saving={update.isPending}
        onSave={(values) => {
          const hasAccount = member.userId != null;
          update.mutate(
            {
              memberId: member.id,
              name: hasAccount ? undefined : values.name,
              email: hasAccount ? undefined : values.email || null,
              role: values.role.trim() || null,
              eventRole: values.eventRole,
            },
            { onSuccess: () => setEditing(false) },
          );
        }}
      /> : null}
    </>
  );
}

function isPendingExpired(inv: WorkspaceInvitationDetails): boolean {
  return new Date(inv.expiresAt) < new Date();
}

function PendingInvitationRow({
  invitation,
  eventId,
  canManageTeam,
}: {
  readonly invitation: WorkspaceInvitationDetails;
  readonly eventId: string;
  readonly canManageTeam: boolean;
}) {
  const revoke = useRevokeWorkspaceInviteMutation(eventId);
  const expired = isPendingExpired(invitation);
  const initials = (invitation.displayName ?? invitation.email)
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-surface sm:flex-nowrap sm:px-4 sm:py-2.5">
      <span className="grid place-items-center w-8 h-8 rounded-full bg-surface-subtle border border-border text-foreground-muted text-xs font-semibold shrink-0">
        {initials}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate">
          {invitation.displayName ?? invitation.email}
        </div>
        {invitation.displayName ? (
          <div className="text-xs text-foreground-muted truncate">{invitation.email}</div>
        ) : null}
      </div>
      <span className="text-xs text-foreground-muted bg-surface-subtle border border-border rounded px-1.5 py-0.5 shrink-0">
        {INVITE_ROLE_LABELS[invitation.eventRole]}
      </span>
      {expired ? (
        <span className="text-xs text-foreground-muted bg-surface-subtle border border-border rounded px-1.5 py-0.5 shrink-0">
          Expired
        </span>
      ) : (
        <span className="text-xs text-warning bg-warning-subtle border border-warning rounded px-1.5 py-0.5 shrink-0">
          Pending
        </span>
      )}
      {canManageTeam ? <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Invitation actions"
            className="grid h-9 w-9 place-items-center rounded text-foreground-muted transition-colors hover:bg-surface hover:text-foreground sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <Icon name="MoreHorizontal" size={15} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            className="text-danger focus:text-danger"
            disabled={revoke.isPending}
            onClick={() => revoke.mutate(invitation.id)}
          >
            {revoke.isPending ? "Revoking…" : "Revoke invite"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu> : null}
    </div>
  );
}

export function TeamRosterTab({ eventId }: { readonly eventId: string }) {
  const { data: session } = useSession();
  const { data: members = [], isLoading } = useEventTeamMembers(eventId);
  const { data: pendingInvitations = [] } =
    useEventWorkspaceInvitations(eventId);
  const { data: orgMembers = [] } = useOrganizationMembers();
  const [inviteOpen, setInviteOpen] = useState(false);
  const authorization = useEventAuthorization(eventId);
  const canManageTeam = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "MANAGE_TEAM",
  );
  const add = useAddTeamMemberMutation(eventId);
  const currentUserId = session?.user?.employee?.id as string | undefined;
  const orgMembersWithoutSelf = orgMembers.filter(
    (member) => member.id !== currentUserId,
  );
  const linkedUserIds = new Set(
    members.map((m) => m.userId).filter((id): id is string => Boolean(id)),
  );
  const availableOrgMembers = orgMembersWithoutSelf.filter(
    (org) => !linkedUserIds.has(org.id),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-5 sm:px-6 lg:pb-14 lg:pt-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end">
        <p className="flex-1 text-sm leading-relaxed text-foreground-muted">
          Team members assigned to this event.
        </p>
        {canManageTeam ? <div className="flex">
          <MainButton
            type="button"
            variant="primaryOutline"
            data-tour="invite-team"
            onClick={() => setInviteOpen(true)}
          >
            <Icon name="Send" size={14} className="mr-1.5" />
            Invite
          </MainButton>
        </div> : null}
      </div>

      {isLoading ? (
        <div className="text-foreground-muted text-sm py-8 text-center">Loading team…</div>
      ) : (
        <>
          {availableOrgMembers.length > 0 ? (
            <div className="mb-6">
              <div className="mb-2">
                <div className="text-xs font-semibold text-foreground">
                  Organization directory
                </div>
                <div className="text-xs text-foreground-muted">
                  Members added during setup. Add them to this event to assign
                  package and service responsibilities.
                </div>
              </div>
              <div className="bg-surface border border-dashed border-primary/40 rounded-lg overflow-hidden divide-y divide-rule">
                {availableOrgMembers.map((org) => (
                  <div
                    key={org.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-foreground">
                        {org.firstName} {org.lastName}
                      </div>
                      <div className="text-xs text-foreground-muted">{org.email}</div>
                    </div>
                    {canManageTeam ? <MainButton
                      size="sm"
                      type="button"
                      variant="outline"
                      onClick={() =>
                        add.mutate({
                          userId: org.id,
                          name: `${org.firstName} ${org.lastName}`,
                          email: org.email,
                          role: null,
                          orgType: "INTERNAL",
                          layer: "PLANNING",
                          eventRole: "COLLABORATOR",
                        })
                      }
                      isDisabled={add.isPending}
                    >
                      Add to event
                    </MainButton> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {members.length === 0 && availableOrgMembers.length === 0 ? (
            <EmptyState
              className="bg-surface border border-border"
              icon={<Icon name="Users" size={20} />}
              title="No team members added yet"
              description="Add members to assign package and service responsibilities."
            />
          ) : null}

          {members.length > 0 ? (
            <div className="bg-surface border border-border rounded-lg overflow-hidden divide-y divide-rule">
              {members.map((m: EventTeamMemberResponse) => (
                <MemberRow key={m.id} member={m} eventId={eventId} canManageTeam={canManageTeam} />
              ))}
            </div>
          ) : null}
        </>
      )}

      {pendingInvitations.length > 0 ? (
        <div className="mt-6">
          <div className="mb-2">
            <div className="text-xs font-semibold text-foreground flex items-center gap-2">
              <Icon name="Users" size={13} className="text-foreground-muted" />
              Pending invitations
              <span className="font-normal text-foreground-muted">
                ({pendingInvitations.length})
              </span>
            </div>
            <div className="text-xs text-foreground-muted">
              Awaiting acceptance — invited members will appear in the team
              roster once they join.
            </div>
          </div>
          <div className="bg-surface border border-border rounded-lg overflow-hidden divide-y divide-rule">
            {pendingInvitations.map((inv) => (
              <PendingInvitationRow
                key={inv.id}
                invitation={inv}
                eventId={eventId}
                canManageTeam={canManageTeam}
              />
            ))}
          </div>
        </div>
      ) : null}

      {canManageTeam ? (
        <InviteTeamModal
          eventId={eventId}
          open={inviteOpen}
          onOpenChange={setInviteOpen}
        />
      ) : null}
    </div>
  );
}
