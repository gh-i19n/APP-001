"use client";

import {
  useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import {
  useEventAuthorization,
  useEventRoleActions,
  useEventRoles,
  useEventTeamMembers,
  } from "@/features/event-workspace/hooks/use-planner-event";
import type { EventAuthorizationAction } from "@eventorch/api/access/event-authorization";
import type {
  EventCustomRole,
  EventRoleDraft,
  EventRoleScope,
  } from "@eventorch/api/contracts/event-roles";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { CheckboxControl } from "@eventorch/ui/components/form-controls";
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
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

const permissionLabels: Partial<Record<EventAuthorizationAction, string>> = {
  VIEW_CONTROL_CENTRE: "View the event Control Centre",
  MANAGE_DEPENDENCIES: "Manage dependencies",
  MANAGE_PACKAGE_TEAM: "Manage the package team",
  MANAGE_ASSIGNED_PACKAGE: "Manage package work",
  MANAGE_ASSIGNED_DELIVERY: "Manage delivery work",
  MANAGE_SERVICE_SOURCING: "Manage provider sourcing",
  ACCEPT_PACKAGE_OUTPUT: "Accept a package output",
  MANAGE_RISKS: "Manage risks",
  COMMENT: "Comment on event work",
  POST_TO_FEED: "Post updates",
};

const scopeLabels: Record<EventRoleScope, string> = {
  EVENT: "Whole event",
  PACKAGE: "One package",
  SERVICE: "One service",
};

const emptyDraft: EventRoleDraft = {
  name: "",
  description: "",
  scope: "PACKAGE",
  permissions: [],
};

export function EventRolesTab({ eventId }: { readonly eventId: string }) {
  const rolesQuery = useEventRoles(eventId);
  const membersQuery = useEventTeamMembers(eventId);
  const authorization = useEventAuthorization(eventId);
  const actions = useEventRoleActions(eventId);
  const [roleEditorOpen, setRoleEditorOpen] = useState(false);
  const [editing, setEditing] = useState<EventCustomRole | null>(null);
  const [draft, setDraft] = useState<EventRoleDraft>(emptyDraft);
  const [assignmentRoleId, setAssignmentRoleId] = useState<string | null>(null);
  const [archiveRoleId, setArchiveRoleId] = useState<string | null>(null);
  const [teamMemberId, setTeamMemberId] = useState("");
  const [resourceId, setResourceId] = useState("");
  const selectedRole = rolesQuery.data?.customRoles.find(
    (role) => role.id === assignmentRoleId,
  );
  const archiveRole = rolesQuery.data?.customRoles.find(
    (role) => role.id === archiveRoleId,
  );
  const workspaceQuery = useCoordinationCommercialWorkspace(
    eventId,
    Boolean(selectedRole && selectedRole.scope !== "EVENT"),
  );

  const canManage = authorization.data?.myEventRole === "LEAD_PLANNER";
  const catalogue = rolesQuery.data;
  const members = membersQuery.data ?? [];
  const eligibleMembers = members.filter((member) => member.userId);
  const packages = workspaceQuery.data?.packages ?? [];
  const activePackages = packages.filter(
    (item) =>
      item.lifecycleStatus !== "CANCELLED" && item.lifecycleStatus !== "CLOSED",
  );
  const resources =
    selectedRole?.scope === "PACKAGE"
      ? activePackages.map((item) => ({
          id: item.id,
          label: `${item.name} · ${item.packageCode.toLowerCase()} · ${item.lifecycleStatus.toLowerCase()}`,
        }))
      : selectedRole?.scope === "SERVICE"
        ? activePackages.flatMap((item) =>
            item.serviceEngagements
              .filter(
                (service) =>
                  service.lifecycleStatus !== "CANCELLED" &&
                  service.lifecycleStatus !== "CLOSED",
              )
              .map((service) => ({
                id: service.id,
                label: `${service.name} · ${item.name} (${item.packageCode.toLowerCase()})`,
              })),
          )
        : [];
  const allowed = catalogue
    ? draft.scope === "EVENT"
      ? catalogue.eventPermissions
      : draft.scope === "PACKAGE"
        ? catalogue.packagePermissions
        : catalogue.servicePermissions
    : [];
  const busy =
    actions.create.isPending ||
    actions.update.isPending ||
    actions.archive.isPending ||
    actions.assign.isPending ||
    actions.remove.isPending;

  function openCreate() {
    setEditing(null);
    setDraft(emptyDraft);
    setRoleEditorOpen(true);
  }

  function openEdit(role: EventCustomRole) {
    setEditing(role);
    setDraft({
      name: role.name,
      description: role.description ?? "",
      scope: role.scope,
      permissions: role.permissions,
    });
    setRoleEditorOpen(true);
  }

  function openAssignments(role: EventCustomRole) {
    setAssignmentRoleId(role.id);
    setTeamMemberId("");
    setResourceId("");
  }

  function togglePermission(permission: EventAuthorizationAction) {
    setDraft((current) => ({
      ...current,
      permissions: current.permissions.includes(permission)
        ? current.permissions.filter((item) => item !== permission)
        : [...current.permissions, permission],
    }));
  }

  async function saveRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !canManage ||
      draft.name.trim().length < 2 ||
      draft.permissions.length === 0
    )
      return;
    try {
      if (editing) await actions.update.mutateAsync({ role: editing, draft });
      else await actions.create.mutateAsync(draft);
      toast.success(editing ? "Role updated" : "Role created");
      setRoleEditorOpen(false);
      setEditing(null);
      setDraft(emptyDraft);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the role.",
      );
    }
  }

  async function assignRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !canManage ||
      !selectedRole ||
      !teamMemberId ||
      (selectedRole.scope !== "EVENT" && !resourceId)
    )
      return;
    try {
      await actions.assign.mutateAsync({
        roleId: selectedRole.id,
        teamMemberId,
        resourceId: selectedRole.scope === "EVENT" ? null : resourceId,
      });
      toast.success("Role assigned");
      setTeamMemberId("");
      setResourceId("");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not assign the role.",
      );
    }
  }

  async function removeAssignment(assignmentId: string) {
    try {
      await actions.remove.mutateAsync(assignmentId);
      toast.success("Assignment removed");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not remove the assignment.",
      );
    }
  }

  async function archiveRoleNow() {
    if (!canManage || !archiveRole) return;
    try {
      await actions.archive.mutateAsync(archiveRole.id);
      toast.success("Role archived");
      setArchiveRoleId(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not archive the role.",
      );
    }
  }

  if (
    rolesQuery.isLoading ||
    membersQuery.isLoading ||
    authorization.isLoading
  ) {
    return (
      <PageContainer className="space-y-4 py-6">
        <LoadingSkeleton className="h-16 w-full" />
        <LoadingSkeleton className="h-48 w-full" />
      </PageContainer>
    );
  }
  if (rolesQuery.isError || membersQuery.isError || authorization.isError) {
    return (
      <PageContainer className="py-6">
        <div
          role="alert"
          className="rounded-lg border border-border bg-surface p-5"
        >
          <p className="font-medium">Custom roles could not be loaded.</p>
          <ActionButton
            type="button"
            variant="outline"
            className="mt-3"
            onClick={() => {
              void rolesQuery.refetch();
              void membersQuery.refetch();
              void authorization.refetch();
            }}
          >
            Try again
          </ActionButton>
        </div>
      </PageContainer>
    );
  }

  const assignments = selectedRole
    ? (catalogue?.assignments.filter(
        (item) => item.roleId === selectedRole.id,
      ) ?? [])
    : [];
  const archivedRoleAssignments = archiveRole
    ? (catalogue?.assignments.filter(
        (item) => item.roleId === archiveRole.id,
      ) ?? [])
    : [];

  function resourceName(id: string | null) {
    if (!id) return null;
    const deliveryPackage = packages.find((item) => item.id === id);
    if (deliveryPackage)
      return `${deliveryPackage.name} (${deliveryPackage.packageCode.toLowerCase()})`;
    const parent = packages.find((item) =>
      item.serviceEngagements.some((service) => service.id === id),
    );
    const service = parent?.serviceEngagements.find((item) => item.id === id);
    return service
      ? `${service.name} · ${parent?.name}`
      : "Unavailable work item";
  }

  return (
    <PageContainer className="space-y-6 pb-12 pt-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Icon name="Shield" size={18} /> Custom roles
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-foreground-muted">
            Give team members additional access to the whole event or specific
            work. Base event access is set in Planning team.
          </p>
        </div>
        {canManage && (
          <ActionButton type="button" onClick={openCreate}>
            <Icon name="Plus" size={16} /> Create role
          </ActionButton>
        )}
      </section>

      {catalogue?.customRoles.length ? (
        <RecordTable aria-label="Custom event roles" className="min-w-[720px]">
          <RecordTableHeader>
            <tr>
              <RecordTableHeading className="w-[30%]">Role</RecordTableHeading>
              <RecordTableHeading>Applies to</RecordTableHeading>
              <RecordTableHeading>Permissions</RecordTableHeading>
              <RecordTableHeading>Members</RecordTableHeading>
              <RecordTableHeading className="text-right">
                <span className="sr-only">Manage role</span>
              </RecordTableHeading>
            </tr>
          </RecordTableHeader>
          <tbody>
            {catalogue.customRoles.map((role) => {
              const count = catalogue.assignments.filter(
                (item) => item.roleId === role.id,
              ).length;
              return (
                <tr key={role.id}>
                  <RecordTableCell>
                    <span className="font-medium">{role.name}</span>
                    {role.description && (
                      <p className="mt-1 text-xs text-foreground-muted">
                        {role.description}
                      </p>
                    )}
                  </RecordTableCell>
                  <RecordTableCell>{scopeLabels[role.scope]}</RecordTableCell>
                  <RecordTableCell className="max-w-64 text-foreground-muted">
                    {role.permissions
                      .map((item) => permissionLabels[item] ?? item)
                      .join(", ")}
                  </RecordTableCell>
                  <RecordTableCell>{count}</RecordTableCell>
                  <RecordTableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <ActionButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openAssignments(role)}
                      >
                        {canManage ? "Assign people" : "View people"}
                      </ActionButton>
                      {canManage && (
                        <ActionButton
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(role)}
                        >
                          Edit
                        </ActionButton>
                      )}
                      {canManage && (
                        <ActionButton
                          type="button"
                          variant="outline"
                          size="sm"
                          isDisabled={count > 0}
                          onClick={() => setArchiveRoleId(role.id)}
                        >
                          Archive
                        </ActionButton>
                      )}
                    </div>
                  </RecordTableCell>
                </tr>
              );
            })}
          </tbody>
        </RecordTable>
      ) : (
        <EmptyState
          icon={<Icon name="Shield" size={20} />}
          title="No custom roles yet"
          description="Create one when a team member needs access beyond their base event role."
          className="p-6 md:p-6"
          titleAs="h3"
        />
      )}

      <p className="mx-auto max-w-5xl text-center text-sm text-foreground-muted">
        Assign Package Leads in their{" "}
        <Link
          href={`/events/${eventId}/coordination/master-plan`}
          className="font-medium text-foreground underline underline-offset-2"
        >
          packages
        </Link>{" "}
        and Service Leads in their{" "}
        <Link
          href={`/events/${eventId}/coordination/services`}
          className="font-medium text-foreground underline underline-offset-2"
        >
          services
        </Link>
        . The standard role guide is in{" "}
        <Link
          href="/settings/roles#event-roles"
          className="font-medium text-foreground underline underline-offset-2"
        >
          Roles & Permissions
        </Link>
        .
      </p>

      <AppDialog
        open={roleEditorOpen}
        onOpenChange={(open) => {
          if (!busy) {
            setRoleEditorOpen(open);
            if (!open) {
              setEditing(null);
              setDraft(emptyDraft);
            }
          }
        }}
        title={editing ? `Edit ${editing.name}` : "Create a custom role"}
        description="Choose what this role can do before assigning it to people."
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="outline"
              isDisabled={busy}
              onClick={() => setRoleEditorOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="event-role-form"
              isDisabled={
                busy ||
                draft.name.trim().length < 2 ||
                draft.permissions.length === 0
              }
            >
              {editing ? "Save changes" : "Create role"}
            </ActionButton>
          </div>
        }
      >
        <form
          id="event-role-form"
          onSubmit={(event) => void saveRole(event)}
          className="space-y-5"
        >
          <FormControl>
            <FormControlLabel htmlFor="event-role-name">Role name</FormControlLabel>
            <TextInput
              id="event-role-name"
              value={draft.name}
              maxLength={80}
              required
              minLength={2}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="event-role-description">
              What this person does
            </FormControlLabel>
            <TextInput
              id="event-role-description"
              value={draft.description}
              maxLength={500}
              onChange={(event) =>
                setDraft({ ...draft, description: event.target.value })
              }
            />
          </FormControl>
          <FormControl>
            <FormControlLabel id="event-role-scope-label">
              Where this role applies
            </FormControlLabel>
            <SelectControl
              value={draft.scope}
              disabled={Boolean(editing)}
              onValueChange={(value) =>
                setDraft((current) => ({
                  ...current,
                  scope: value as EventRoleScope,
                  permissions: [],
                }))
              }
            >
              <SelectControlTrigger
                aria-labelledby="event-role-scope-label"
                className="w-full"
              >
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {(Object.keys(scopeLabels) as EventRoleScope[]).map((scope) => (
                  <SelectControlItem key={scope} value={scope}>
                    {scopeLabels[scope]}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
            {editing && (
              <FormControlDescription>
                Scope stays fixed after a role is created.
              </FormControlDescription>
            )}
          </FormControl>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Permissions</legend>
            <div className="grid gap-3">
              {allowed.map((permission) => (
                <label
                  key={permission}
                  className="flex min-h-9 cursor-pointer items-center gap-3 text-sm"
                >
                  <CheckboxControl
                    checked={draft.permissions.includes(permission)}
                    onCheckedChange={() => togglePermission(permission)}
                  />
                  {permissionLabels[permission] ?? permission}
                </label>
              ))}
            </div>
          </fieldset>
        </form>
      </AppDialog>

      <AppDialog
        open={Boolean(selectedRole)}
        onOpenChange={(open) => {
          if (!open && !busy) setAssignmentRoleId(null);
        }}
        title={
          selectedRole ? `${selectedRole.name} · people` : "Role assignments"
        }
        description={
          selectedRole
            ? `This role applies to ${scopeLabels[selectedRole.scope].toLowerCase()}.`
            : undefined
        }
        footer={
          <div className="flex justify-end">
            <ActionButton
              type="button"
              variant="outline"
              isDisabled={busy}
              onClick={() => setAssignmentRoleId(null)}
            >
              Done
            </ActionButton>
          </div>
        }
      >
        {selectedRole && (
          <div className="space-y-6">
            <section>
              <h3 className="text-sm font-semibold">Current assignments</h3>
              {assignments.length ? (
                <ul
                  className="mt-3 space-y-3"
                  aria-label={`Assignments for ${selectedRole.name}`}
                >
                  {assignments.map((assignment) => (
                    <li
                      key={assignment.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-subtle p-3 text-sm"
                    >
                      <span>
                        <span className="font-medium">
                          {members.find(
                            (item) => item.id === assignment.teamMemberId,
                          )?.name ?? "Former member"}
                        </span>
                        {assignment.resourceId && (
                          <span className="block text-foreground-muted">
                            {workspaceQuery.isLoading
                              ? "Loading work item…"
                              : resourceName(assignment.resourceId)}
                          </span>
                        )}
                      </span>
                      {canManage && (
                        <ActionButton
                          type="button"
                          variant="outline"
                          size="sm"
                          isDisabled={busy}
                          onClick={() => void removeAssignment(assignment.id)}
                        >
                          Remove
                        </ActionButton>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-foreground-muted">
                  No one has this role yet.
                </p>
              )}
            </section>
            {canManage && (
              <form
                onSubmit={(event) => void assignRole(event)}
                className="space-y-4"
              >
                <h3 className="text-sm font-semibold">Assign this role</h3>
                <FormControl>
                  <FormControlLabel id="event-role-member-label">
                    Team member
                  </FormControlLabel>
                  <SelectControl value={teamMemberId} onValueChange={setTeamMemberId}>
                    <SelectControlTrigger
                      aria-labelledby="event-role-member-label"
                      className="w-full"
                    >
                      <SelectControlValue placeholder="Choose a member" />
                    </SelectControlTrigger>
                    <SelectControlContent>
                      {eligibleMembers.map((member) => (
                        <SelectControlItem key={member.id} value={member.id}>
                          {member.name}
                        </SelectControlItem>
                      ))}
                    </SelectControlContent>
                  </SelectControl>
                  {eligibleMembers.length === 0 && (
                    <FormControlDescription>
                      Add an event team member before assigning a role.
                    </FormControlDescription>
                  )}
                </FormControl>
                {selectedRole.scope !== "EVENT" && (
                  <FormControl>
                    <FormControlLabel id="event-role-resource-label">
                      {selectedRole.scope === "PACKAGE" ? "Package" : "Service"}
                    </FormControlLabel>
                    <SelectControl
                      value={resourceId}
                      onValueChange={setResourceId}
                      disabled={
                        workspaceQuery.isLoading ||
                        workspaceQuery.isError ||
                        resources.length === 0
                      }
                    >
                      <SelectControlTrigger
                        aria-labelledby="event-role-resource-label"
                        className="w-full"
                      >
                        <SelectControlValue
                          placeholder={`Choose a ${selectedRole.scope.toLowerCase()}`}
                        />
                      </SelectControlTrigger>
                      <SelectControlContent>
                        {resources.map((resource) => (
                          <SelectControlItem key={resource.id} value={resource.id}>
                            {resource.label}
                          </SelectControlItem>
                        ))}
                      </SelectControlContent>
                    </SelectControl>
                    {workspaceQuery.isLoading && (
                      <FormControlDescription>
                        Loading available work…
                      </FormControlDescription>
                    )}
                    {workspaceQuery.isError && (
                      <div role="alert" className="text-sm text-danger">
                        Packages and services could not be loaded.{" "}
                        <ActionButton
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void workspaceQuery.refetch()}
                        >
                          Try again
                        </ActionButton>
                      </div>
                    )}
                    {!workspaceQuery.isLoading &&
                      !workspaceQuery.isError &&
                      resources.length === 0 && (
                        <FormControlDescription>
                          No active {selectedRole.scope.toLowerCase()} is
                          available yet.
                        </FormControlDescription>
                      )}
                  </FormControl>
                )}
                <ActionButton
                  type="submit"
                  isDisabled={
                    busy ||
                    !teamMemberId ||
                    (selectedRole.scope !== "EVENT" && !resourceId)
                  }
                >
                  Assign role
                </ActionButton>
              </form>
            )}
          </div>
        )}
      </AppDialog>

      <AppDialog
        open={Boolean(archiveRole)}
        onOpenChange={(open) => {
          if (!open && !busy) setArchiveRoleId(null);
        }}
        title={archiveRole ? `Archive ${archiveRole.name}?` : "Archive role"}
        description="This role will no longer be available for new assignments."
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="outline"
              isDisabled={busy}
              onClick={() => setArchiveRoleId(null)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={busy || archivedRoleAssignments.length > 0}
              onClick={() => void archiveRoleNow()}
            >
              Archive role
            </ActionButton>
          </div>
        }
      >
        <p className="text-sm text-foreground-muted">
          A role must have no assignments before it can be archived.
        </p>
      </AppDialog>
    </PageContainer>
  );
}
