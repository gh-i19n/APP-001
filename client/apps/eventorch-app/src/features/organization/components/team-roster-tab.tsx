"use client";

import {
  useAddTeamMemberMutation,
  useEventAuthorization,
  useEventTeamMembers,
  useOrganizationMembers,
  useRemoveTeamMemberMutation,
  useUpdateTeamMemberMutation,
  } from "@/features/event-workspace/hooks/use-planner-event";
import {
  INVITE_ROLE_LABELS,
  INVITE_ROLE_OPTIONS,
  } from "@/features/invitations/lib/invite-role-labels";
import type { WorkspaceInvitationDetails } from "@/features/invitations/services/workspace-invitation.service";
import {
  useEventWorkspaceInvitations,
  useRevokeWorkspaceInviteMutation,
  } from "@/features/invitations/services/workspace-invitation.service";
import { useCan,
  useSession } from "@/infrastructure/session/index";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type {
  EventRole,
  EventTeamMemberResponse,
  } from "@eventorch/api/contracts/corporate-planning";
import type { OrganizationMember } from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { isTimestampBeforeNow } from "@eventorch/ui/lib/utils/date-time";
import { MemberAvatar } from "@eventorch/ui/components/member-avatar";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelAction,
  ContentPanelBody,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
  } from "@eventorch/ui/components/content-panel";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuSeparator,
  ActionMenuTrigger,
  } from "@eventorch/ui/components/menu-composition";
import {
  FormControl,
  FormControlDescription,
  FormControlLabel,
  } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
  } from "@eventorch/ui/components/select-control";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

interface MemberFormValues {
  name: string;
  email: string;
  role: string;
  eventRole: EventRole;
}

function teamTitle(role: string | null | undefined): string {
  return role === "ORG_ADMIN" || role === "ORG_MEMBER" ? "" : (role ?? "");
}

function organizationRoleLabel(role: string): string {
  return role === "ORG_ADMIN"
    ? "Admin"
    : role === "ORG_MEMBER"
      ? "Member"
      : role;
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
      title="Edit team member"
      className="max-w-xl!"
      footer={
        <div className="flex justify-end gap-2">
          <ActionButton
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            isDisabled={saving}
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            onClick={() => onSave(values)}
            isDisabled={!canSave || saving}
          >
            {saving ? "Saving…" : "Save changes"}
          </ActionButton>
        </div>
      }
    >
      <div className="grid gap-3.5 py-1">
        {hasAccount ? (
          <ContentPanel className="gap-1.5 bg-surface-subtle px-3 py-2.5">
            <div className="text-sm font-medium text-foreground">
              {values.name}
            </div>
            <div className="text-xs text-foreground-muted">
              {values.email || "No email on file"}
            </div>
            <div className="text-xs text-foreground-muted">
              Name and email come from their Eventorch account and can&rsquo;t
              be edited here.
            </div>
          </ContentPanel>
        ) : (
          <>
            <FormControl>
              <FormControlLabel htmlFor="member-name">Name *</FormControlLabel>
              <TextInput
                id="member-name"
                value={values.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="Full name"
                className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
              />
            </FormControl>
            <FormControl>
              <FormControlLabel htmlFor="member-email">Email</FormControlLabel>
              <TextInput
                id="member-email"
                type="email"
                value={values.email}
                onChange={(e) => set({ email: e.target.value })}
                placeholder="email@example.com"
                className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
              />
            </FormControl>
          </>
        )}
        <FormControl>
          <FormControlLabel htmlFor="member-role">Team title (optional)</FormControlLabel>
          <TextInput
            id="member-role"
            value={values.role}
            onChange={(e) => set({ role: e.target.value })}
            placeholder="e.g. Technical Producer"
            className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
          />
          <FormControlDescription>
            A title your team uses, such as Technical Producer. It does not
            change access.
          </FormControlDescription>
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="member-access-role">
            Base event access
          </FormControlLabel>
          <SelectControl
            value={values.eventRole}
            onValueChange={(v) => set({ eventRole: v as EventRole })}
          >
            <SelectControlTrigger
              id="member-access-role"
              className="w-full bg-surface border-border text-foreground"
            >
              <SelectControlValue>{INVITE_ROLE_LABELS[values.eventRole]}</SelectControlValue>
            </SelectControlTrigger>
            <SelectControlContent>
              {values.eventRole === "DELIVERY_LEAD" ? (
                <SelectControlItem value="DELIVERY_LEAD" disabled>
                  Delivery Lead (legacy assignment)
                </SelectControlItem>
              ) : null}
              {INVITE_ROLE_OPTIONS.map((option) => (
                <SelectControlItem key={option.value} value={option.value}>
                  <div className="flex flex-col items-start gap-0.5">
                    <span className="text-sm text-foreground">
                      {option.label}
                    </span>
                    <span className="text-xs text-foreground-muted">
                      {option.description}
                    </span>
                  </div>
                </SelectControlItem>
              ))}
            </SelectControlContent>
          </SelectControl>
          <FormControlDescription>
            {values.eventRole === "DELIVERY_LEAD"
              ? "This older event-wide role can be kept while editing the title, or replaced with a current base role. "
              : null}
            Assign Package Leads in their packages and Service Leads in their
            services. The Lead Planner manages custom roles.
          </FormControlDescription>
        </FormControl>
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
      <tr className="group">
        <RecordTableCell>
          <div className="flex min-w-0 items-center gap-3">
            <MemberAvatar
              className="border border-border"
              fallbackClassName="bg-primary-subtle text-xs font-semibold text-primary"
              initials={member.initials}
              name={member.name}
              src="https://github.com/shadcn.png"
            />
            <div className="min-w-0">
              <div className="truncate font-medium">{member.name}</div>
              <div className="truncate text-xs text-foreground-muted">
                {member.email || "No email on file"}
              </div>
            </div>
          </div>
        </RecordTableCell>
        <RecordTableCell className="text-foreground-muted">
          {teamTitle(member.role) || "Not specified"}
        </RecordTableCell>
        <RecordTableCell>
          <StatusPill variant="secondary">
            {INVITE_ROLE_LABELS[member.eventRole]}
          </StatusPill>
        </RecordTableCell>
        <RecordTableCell className="w-12 text-right">
          {canManageTeam ? (
            <ActionMenuRoot>
              <ActionMenuTrigger asChild>
                <ActionButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  ariaLabel={`Actions for ${member.name}`}
                  isIconOnly
                  icon={<Icon name="MoreHorizontal" size={15} />}
                  className="size-9 text-foreground-muted sm:size-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                />
              </ActionMenuTrigger>
              <ActionMenuContent align="end">
                <ActionMenuItem onClick={() => setEditing(true)}>
                  Edit
                </ActionMenuItem>
                <ActionMenuSeparator />
                <ActionMenuItem
                  className="text-danger focus:text-danger"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(member.id)}
                >
                  {remove.isPending ? "Removing…" : "Remove"}
                </ActionMenuItem>
              </ActionMenuContent>
            </ActionMenuRoot>
          ) : null}
        </RecordTableCell>
      </tr>

      {canManageTeam ? (
        <MemberDialog
          open={editing}
          onOpenChange={(open) => {
            if (!open) setEditing(false);
          }}
          initial={{
            name: member.name,
            email: member.email ?? "",
            role: teamTitle(member.role),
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
                role: values.role.trim(),
                eventRole:
                  values.eventRole === member.eventRole
                    ? undefined
                    : values.eventRole,
              },
              { onSuccess: () => setEditing(false) },
            );
          }}
        />
      ) : null}
    </>
  );
}

function isPendingExpired(inv: WorkspaceInvitationDetails): boolean {
  return isTimestampBeforeNow(inv.expiresAt);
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
    <tr className="group">
      <RecordTableCell>
        <div className="flex min-w-0 items-center gap-3">
          <MemberAvatar
            className="border border-border"
            fallbackClassName="text-xs font-semibold text-foreground-muted"
            initials={initials}
            name={invitation.displayName ?? invitation.email}
            src="https://github.com/shadcn.png"
          />
          <div className="min-w-0">
            <div className="truncate font-medium">
              {invitation.displayName ?? invitation.email}
            </div>
            {invitation.displayName ? (
              <div className="truncate text-xs text-foreground-muted">
                {invitation.email}
              </div>
            ) : null}
          </div>
        </div>
      </RecordTableCell>
      <RecordTableCell>
        <StatusPill variant="secondary">
          {INVITE_ROLE_LABELS[invitation.eventRole]}
        </StatusPill>
      </RecordTableCell>
      <RecordTableCell>
        <StatusPill variant={expired ? "outline" : "warning"}>
          {expired ? "Expired" : "Pending"}
        </StatusPill>
      </RecordTableCell>
      <RecordTableCell className="w-12 text-right">
        {canManageTeam ? (
          <ActionMenuRoot>
            <ActionMenuTrigger asChild>
              <ActionButton
                type="button"
                variant="ghost"
                size="icon"
                ariaLabel={`Actions for ${invitation.displayName ?? invitation.email}`}
                isIconOnly
                icon={<Icon name="MoreHorizontal" size={15} />}
                className="size-9 text-foreground-muted sm:size-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              />
            </ActionMenuTrigger>
            <ActionMenuContent align="end">
              <ActionMenuItem
                className="text-danger focus:text-danger"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(invitation.id)}
              >
                {revoke.isPending ? "Revoking…" : "Revoke invite"}
              </ActionMenuItem>
            </ActionMenuContent>
          </ActionMenuRoot>
        ) : null}
      </RecordTableCell>
    </tr>
  );
}

function OrganizationDirectoryDialog({
  open,
  onOpenChange,
  members,
  isLoading,
  isError,
  onRetry,
  addingMemberIds,
  onAdd,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly members: readonly OrganizationMember[];
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly onRetry: () => void;
  readonly addingMemberIds: ReadonlySet<string>;
  readonly onAdd: (member: OrganizationMember) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const filteredMembers = members.filter((member) =>
    `${member.firstName} ${member.lastName} ${member.email} ${member.role}`
      .toLowerCase()
      .includes(query),
  );

  return (
    <AppDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setSearch("");
        onOpenChange(nextOpen);
      }}
      title="Add from organization"
      description="Choose existing organization members to add to this event planning team."
      className="h-[min(90dvh,56rem)] max-w-3xl!"
      bodyClassName="flex flex-col overflow-hidden"
    >
      <FormControl className="shrink-0">
        <FormControlLabel htmlFor="organization-member-search" className="sr-only">
          Search organization members
        </FormControlLabel>
        <div className="relative">
          <Icon
            name="Search"
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted"
          />
          <TextInput
            id="organization-member-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, email, or role"
            className="pl-9"
          />
        </div>
      </FormControl>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md">
        {isLoading ? (
          <div aria-label="Loading organization members" className="space-y-3">
            {[0, 1, 2].map((row) => (
              <LoadingSkeleton key={row} className="h-12 w-full" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            className="bg-surface"
            icon={<Icon name="AlertCircle" size={20} />}
            title="Could not load organization members"
            description="Try again. The organization directory is needed before a member can be assigned."
            actions={
              <ActionButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                Try again
              </ActionButton>
            }
          />
        ) : filteredMembers.length > 0 ? (
          <RecordTable containerClassName="rounded-md">
            <RecordTableHeader className="sticky top-0 z-10 bg-muted">
              <tr>
                <RecordTableHeading>Member</RecordTableHeading>
                <RecordTableHeading>Organization role</RecordTableHeading>
                <RecordTableHeading>
                  <span className="sr-only">Action</span>
                </RecordTableHeading>
              </tr>
            </RecordTableHeader>
            <tbody>
              {filteredMembers.map((member) => {
                const name = `${member.firstName} ${member.lastName}`;
                const initials =
                  `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();
                const isAdding = addingMemberIds.has(member.id);

                return (
                  <tr key={member.id}>
                    <RecordTableCell>
                      <div className="flex min-w-0 items-center gap-3">
                        <MemberAvatar
                          className="border border-border"
                          fallbackClassName="text-xs font-semibold"
                          initials={initials}
                          name={name}
                          src="https://github.com/shadcn.png"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{name}</div>
                          <div className="truncate text-xs text-foreground-muted">
                            {member.email}
                          </div>
                        </div>
                      </div>
                    </RecordTableCell>
                    <RecordTableCell className="text-foreground-muted">
                      {organizationRoleLabel(member.role)}
                    </RecordTableCell>
                    <RecordTableCell className="text-right">
                      <ActionButton
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={() => void onAdd(member)}
                        isLoading={isAdding}
                        isDisabled={isAdding}
                        aria-label={isAdding ? `Adding ${name}` : `Add ${name}`}
                      >
                        {!isAdding ? (
                          <Icon name="Add" size={13} className="mr-1.5" />
                        ) : null}
                        {isAdding ? "Adding…" : "Add"}
                      </ActionButton>
                    </RecordTableCell>
                  </tr>
                );
              })}
            </tbody>
          </RecordTable>
        ) : (
          <EmptyState
            className="bg-surface"
            icon={<Icon name="People" size={20} />}
            title={query ? "No matching members" : "No members available"}
            description={
              query
                ? "Try a different name, email, or role."
                : "Everyone in the organization is already assigned to this event."
            }
          />
        )}
      </div>
    </AppDialog>
  );
}

export function TeamRosterTab({ eventId }: { readonly eventId: string }) {
  const { data: session } = useSession();
  const membersQuery = useEventTeamMembers(eventId);
  const { data: members = [], isLoading } = membersQuery;
  const { can } = useCan();
  const canManageOrganization = can("org.members.manage");
  const organizationMembersQuery = useOrganizationMembers();
  const { data: orgMembers = [] } = organizationMembersQuery;
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const router = useRouter();
  const authorization = useEventAuthorization(eventId);
  const canManageTeam = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "MANAGE_TEAM",
  );
  const invitationsQuery = useEventWorkspaceInvitations(eventId, canManageTeam);
  const { data: pendingInvitations = [] } = invitationsQuery;
  const add = useAddTeamMemberMutation(eventId);
  const pendingOrganizationAdds = useRef(new Set<string>());
  const [addingMemberIds, setAddingMemberIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const currentUserId = session?.user?.employee?.id as string | undefined;
  const orgMembersWithoutSelf = orgMembers
    .filter((member) => member.id !== currentUserId)
    .filter((member) => member.membershipStatus !== "SUSPENDED");
  const linkedUserIds = new Set(
    members.map((m) => m.userId).filter((id): id is string => Boolean(id)),
  );
  const availableOrgMembers = orgMembersWithoutSelf.filter(
    (org) => !linkedUserIds.has(org.id),
  );

  async function addOrganizationMember(member: OrganizationMember) {
    if (pendingOrganizationAdds.current.has(member.id)) return;

    pendingOrganizationAdds.current.add(member.id);
    setAddingMemberIds(new Set(pendingOrganizationAdds.current));
    try {
      await add.mutateAsync({
        userId: member.id,
        name: `${member.firstName} ${member.lastName}`,
        email: member.email,
        role: null,
        orgType: "INTERNAL",
        layer: "PLANNING",
        eventRole: "COLLABORATOR",
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not add ${member.firstName} to the team.`,
      );
    } finally {
      pendingOrganizationAdds.current.delete(member.id);
      setAddingMemberIds(new Set(pendingOrganizationAdds.current));
    }
  }

  return (
    <PageContainer className="pb-10 pt-5 lg:pb-14 lg:pt-6">
      {isLoading ? (
        <ContentPanel aria-label="Loading planning team">
          <ContentPanelHeader>
            <LoadingSkeleton className="h-4 w-32" />
            <LoadingSkeleton className="h-3 w-64 max-w-full" />
          </ContentPanelHeader>
          <ContentPanelBody className="space-y-3 px-0">
            {[0, 1, 2].map((row) => (
              <div
                className="flex items-center gap-3 border-t border-border px-4 pt-3"
                key={row}
              >
                <LoadingSkeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <LoadingSkeleton className="h-3 w-40" />
                  <LoadingSkeleton className="h-3 w-56 max-w-full" />
                </div>
              </div>
            ))}
          </ContentPanelBody>
        </ContentPanel>
      ) : (
        <div className="space-y-6 mt-4">
          <ContentPanel className="bg-transparent border-none p-0">
            <ContentPanelHeader>
              <ContentPanelTitle>Planning team</ContentPanelTitle>
              <ContentPanelDescription>
                {members.length > 0
                  ? `${members.length} ${members.length === 1 ? "member" : "members"} assigned to this event.`
                  : "Add members to assign package and service responsibilities."}
              </ContentPanelDescription>
              {canManageTeam ? (
                <ContentPanelAction className="col-start-1 row-start-3 mt-3 justify-self-start sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:justify-self-end">
                  <div className="flex flex-wrap justify-end gap-2">
                    {availableOrgMembers.length > 0 ||
                    organizationMembersQuery.isLoading ||
                    organizationMembersQuery.isError ? (
                      <ActionButton
                        type="button"
                        variant="outline"
                        onClick={() => setDirectoryOpen(true)}
                      >
                        <Icon name="People" size={14} className="mr-1.5" />
                        Add from organization
                      </ActionButton>
                    ) : null}
                    {canManageOrganization ? (
                      <ActionButton
                        type="button"
                        variant="primary"
                        data-tour="add-organization-member"
                        onClick={() =>
                          router.push(
                            `/settings/collaborators?returnTo=${encodeURIComponent(`/events/${eventId}/people?tab=team`)}`,
                          )
                        }
                      >
                        <Icon name="Add" size={14} className="mr-1.5" />
                        Add organization member
                      </ActionButton>
                    ) : null}
                  </div>
                </ContentPanelAction>
              ) : null}
            </ContentPanelHeader>
            {membersQuery.isError ? (
              <ContentPanelBody className="px-0">
                <EmptyState
                  className="bg-surface"
                  icon={<Icon name="AlertCircle" size={20} />}
                  title="Could not load the planning team"
                  description="Check your connection and try again."
                  actions={
                    <ActionButton
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void membersQuery.refetch()}
                    >
                      Try again
                    </ActionButton>
                  }
                />
              </ContentPanelBody>
            ) : members.length > 0 ? (
              <ContentPanelBody className="px-0">
                <RecordTable containerClassName="rounded-md">
                  <RecordTableHeader>
                    <tr>
                      <RecordTableHeading>Member</RecordTableHeading>
                      <RecordTableHeading>Team title</RecordTableHeading>
                      <RecordTableHeading>Access</RecordTableHeading>
                      <RecordTableHeading>
                        <span className="sr-only">Actions</span>
                      </RecordTableHeading>
                    </tr>
                  </RecordTableHeader>
                  <tbody>
                    {members.map((m: EventTeamMemberResponse) => (
                      <MemberRow
                        key={m.id}
                        member={m}
                        eventId={eventId}
                        canManageTeam={canManageTeam}
                      />
                    ))}
                  </tbody>
                </RecordTable>
              </ContentPanelBody>
            ) : (
              <ContentPanelBody className="px-0">
                <EmptyState
                  className="bg-surface"
                  icon={<Icon name="People" size={20} />}
                  title="No team members added yet"
                  description={
                    canManageTeam
                      ? availableOrgMembers.length > 0
                        ? "Add an active organization member to this event, then assign their event role."
                        : canManageOrganization
                          ? "Add a person to your organization first, then assign them to this event."
                          : "Ask an organization admin to add a member before assigning them to this event."
                      : "Event team access is managed by a planner with team management permission."
                  }
                />
              </ContentPanelBody>
            )}
          </ContentPanel>
        </div>
      )}

      {pendingInvitations.length > 0 ? (
        <ContentPanel className="mt-6">
          <ContentPanelHeader>
            <ContentPanelTitle className="flex items-center gap-2">
              <Icon name="People" size={15} className="text-foreground-muted" />
              Pending invitations
            </ContentPanelTitle>
            <ContentPanelDescription>
              Awaiting acceptance. Invited members appear in the roster after
              they join.
            </ContentPanelDescription>
          </ContentPanelHeader>
          <ContentPanelBody className="px-0">
            <RecordTable containerClassName="rounded-md">
              <RecordTableHeader>
                <tr>
                  <RecordTableHeading>Invitee</RecordTableHeading>
                  <RecordTableHeading>Access</RecordTableHeading>
                  <RecordTableHeading>Status</RecordTableHeading>
                  <RecordTableHeading>
                    <span className="sr-only">Actions</span>
                  </RecordTableHeading>
                </tr>
              </RecordTableHeader>
              <tbody>
                {pendingInvitations.map((inv) => (
                  <PendingInvitationRow
                    key={inv.id}
                    invitation={inv}
                    eventId={eventId}
                    canManageTeam={canManageTeam}
                  />
                ))}
              </tbody>
            </RecordTable>
          </ContentPanelBody>
        </ContentPanel>
      ) : null}

      {invitationsQuery.isError && canManageOrganization ? (
        <EmptyState
          className="mt-4 bg-surface"
          icon={<Icon name="AlertCircle" size={18} />}
          title="Could not load pending invitations"
          description="The event team list is available. Try loading invitation status again."
          actions={
            <ActionButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void invitationsQuery.refetch()}
            >
              Try again
            </ActionButton>
          }
        />
      ) : null}

      {canManageTeam ? (
        <OrganizationDirectoryDialog
          open={directoryOpen}
          onOpenChange={setDirectoryOpen}
          members={availableOrgMembers}
          isLoading={organizationMembersQuery.isLoading}
          isError={organizationMembersQuery.isError}
          onRetry={() => void organizationMembersQuery.refetch()}
          addingMemberIds={addingMemberIds}
          onAdd={addOrganizationMember}
        />
      ) : null}
    </PageContainer>
  );
}
