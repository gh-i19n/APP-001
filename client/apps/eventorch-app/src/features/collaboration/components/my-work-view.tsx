"use client";

import {
  AdHocTaskDetail } from "@/features/collaboration/components/ad-hoc-task-detail";
import { AddTaskDialog } from "@/features/collaboration/components/add-task-dialog";
import { TaskCard } from "@/features/collaboration/components/task-card";
import { useMyWork } from "@/features/collaboration/hooks/use-collaboration";
import {
  getMyPackageResponsibilities,
  groupMyWorkByPackage,
  resolveSelectedWorkId,
  sortMyWork,
  workSourceLabel,
  type PackageAssigneeCount,
  } from "@/features/collaboration/utilities/my-work-model";
import { ClarificationQuestionsPanel } from "@/features/concept/components/clarification-questions-panel";
import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { PACKAGE_TEAM_ROLE_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useEventAuthorization,
  useEventTeamMembers,
  useOrganizationMembers,
  } from "@/features/event-workspace/hooks/use-planner-event";
import { useSession } from "@/infrastructure/session/index";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type { TaskDto } from "@eventorch/api/contracts/collaboration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { PlanningChecklistIllustration } from "@eventorch/ui/illustrations/planning-checklist-illustration";
import { WorkItemSelectionIllustration } from "@eventorch/ui/illustrations/work-item-selection-illustration";
import {
  DisclosureGroup,
  DisclosureContent,
  DisclosureItem,
  DisclosureTrigger,
  } from "@eventorch/ui/components/disclosure-group";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
  } from "@eventorch/ui/components/content-panel";
import { ScrollableRegion } from "@eventorch/ui/components/workflow-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlGroup,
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
import {
  SegmentedControl,
  SegmentedControlOption,
} from "@eventorch/ui/components/workflow-controls";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type WorkStatusFilter = "OPEN" | "COMPLETED";

function packageHref(
  eventId: string,
  packageId: string | null,
): string | undefined {
  return packageId
    ? `/events/${eventId}/coordination/packages/${packageId}`
    : undefined;
}

function packageMessagesHref(
  eventId: string,
  packageId: string | null,
): string | undefined {
  return packageId
    ? `/events/${eventId}/messages?package=${packageId}`
    : undefined;
}

function AssigneeList({
  assignments,
}: {
  readonly assignments: readonly PackageAssigneeCount[];
}) {
  return (
    <div className="min-w-0">
      {assignments.length > 0 ? (
        <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
          {assignments.map((assignment) => (
            <li className="text-sm" key={assignment.id}>
              <span className="font-medium">{assignment.name}</span>
              <span className="text-foreground-muted">
                {" "}
                · {assignment.count}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-sm text-foreground-muted">None assigned</span>
      )}
    </div>
  );
}

/**
 * The signed-in planner's assigned work for this event. The queue is the
 * primary surface; discussion lives in Messages, linked from the package
 * context each item belongs to.
 */
export function MyWorkView() {
  const params = useParams<{ readonly eventId?: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const requestedId = searchParams.get("taskId");
  const { data: session, status: sessionStatus } = useSession();
  const authorization = useEventAuthorization(eventId);
  const canCreateTask = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "GOVERN_COORDINATION",
  );
  const myWork = useMyWork(eventId);
  const commercialWorkspace = useCoordinationCommercialWorkspace(eventId);
  const eventTeam = useEventTeamMembers(eventId);
  const members = useOrganizationMembers();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [appliedRequestedId, setAppliedRequestedId] = useState<string | null>(
    null,
  );
  const [statusFilter, setStatusFilter] = useState<WorkStatusFilter>("OPEN");
  const [packageFilter, setPackageFilter] = useState("ALL");
  const [openGroups, setOpenGroups] = useState<readonly string[]>([]);
  const [addTaskOpen, setAddTaskOpen] = useState(false);

  const packages = useMemo(
    () => commercialWorkspace.data?.packages ?? [],
    [commercialWorkspace.data?.packages],
  );
  const currentTeamMemberId =
    eventTeam.data?.find((member) => member.userId === session?.user.id)?.id ??
    null;

  const packageNameById = useMemo(
    () =>
      new Map(
        packages.map((deliveryPackage) => [
          deliveryPackage.id,
          deliveryPackage.name,
        ]),
      ),
    [packages],
  );

  const items = useMemo(() => sortMyWork(myWork.data ?? []), [myWork.data]);

  const packageResponsibilities = useMemo(
    () =>
      getMyPackageResponsibilities(
        packages,
        currentTeamMemberId,
        session?.user.id ?? null,
        eventTeam.data ?? [],
      ),
    [packages, currentTeamMemberId, session?.user.id, eventTeam.data],
  );

  const openItems = useMemo(
    () => items.filter((item) => item.status !== "DONE"),
    [items],
  );
  const completedItems = useMemo(
    () => items.filter((item) => item.status === "DONE"),
    [items],
  );
  const statusItems = statusFilter === "OPEN" ? openItems : completedItems;
  const allGroups = useMemo(
    () => groupMyWorkByPackage(items, packageNameById),
    [items, packageNameById],
  );
  const workGroups = useMemo(
    () =>
      groupMyWorkByPackage(statusItems, packageNameById).filter((group) =>
        packageFilter === "ALL"
          ? true
          : packageFilter === "EVENT"
            ? group.packageId === null
            : group.packageId === packageFilter,
      ),
    [statusItems, packageNameById, packageFilter],
  );
  const visibleItems = useMemo(
    () => workGroups.flatMap((group) => group.items),
    [workGroups],
  );
  const packageOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const responsibility of packageResponsibilities) {
      names.set(
        responsibility.deliveryPackage.id,
        responsibility.deliveryPackage.name,
      );
    }
    for (const group of allGroups) {
      if (group.packageId) names.set(group.packageId, group.label);
    }
    return [...names.entries()];
  }, [packageResponsibilities, allGroups]);
  const hasEventLevelWork = allGroups.some((group) => group.packageId === null);

  useEffect(() => {
    if (packageFilter === "ALL") return;
    if (packageFilter === "EVENT") {
      if (!hasEventLevelWork) setPackageFilter("ALL");
      return;
    }
    if (!packageOptions.some(([packageId]) => packageId === packageFilter)) {
      setPackageFilter("ALL");
    }
  }, [packageFilter, packageOptions, hasEventLevelWork]);

  useEffect(() => {
    if (!myWork.isSuccess) return;

    if (requestedId !== appliedRequestedId) {
      const requestedItem = requestedId
        ? items.find((item) => item.id === requestedId)
        : null;
      setAppliedRequestedId(requestedId);
      if (requestedItem) {
        setStatusFilter(requestedItem.status === "DONE" ? "COMPLETED" : "OPEN");
        setSelectedId(requestedItem.id);
        return;
      }
    }

    const nextId = resolveSelectedWorkId(visibleItems, selectedId, null);
    if (nextId !== selectedId) setSelectedId(nextId);
  }, [
    myWork.isSuccess,
    items,
    requestedId,
    appliedRequestedId,
    visibleItems,
    selectedId,
  ]);

  const selectedItem = useMemo(
    () => visibleItems.find((item) => item.id === selectedId) ?? null,
    [visibleItems, selectedId],
  );

  useEffect(() => {
    if (!selectedItem) return;
    const groupId =
      selectedItem.contextType === "DELIVERY_PACKAGE_TASK" &&
      selectedItem.parentContextId
        ? selectedItem.parentContextId
        : "event-work";
    setOpenGroups((current) =>
      current.includes(groupId) ? current : [...current, groupId],
    );
  }, [selectedItem]);

  // Package context for the Messages deep link. Only package tasks resolve
  // to a package conversation; ad-hoc and clarification items have none.
  const messagePackageId =
    selectedItem?.contextType === "DELIVERY_PACKAGE_TASK"
      ? (selectedItem.parentContextId ?? null)
      : null;
  const messagesHref =
    eventId != null
      ? packageMessagesHref(eventId, messagePackageId)
      : undefined;
  const responsibilityQueryLoading =
    Boolean(eventId) &&
    (commercialWorkspace.isLoading ||
      eventTeam.isLoading ||
      sessionStatus === "loading");
  const responsibilityQueryError =
    commercialWorkspace.isError || eventTeam.isError;
  const showPackageResponsibilities =
    responsibilityQueryLoading ||
    responsibilityQueryError ||
    packageResponsibilities.length > 0;
  const selectedPackageResponsibility = packageResponsibilities.find(
    (responsibility) => responsibility.deliveryPackage.id === packageFilter,
  );
  const emptyWorkDescription = selectedPackageResponsibility
    ? selectedPackageResponsibility.deliveryPackage.lifecycleStatus ===
        "DRAFT" ||
      selectedPackageResponsibility.deliveryPackage.lifecycleStatus ===
        "PLANNED"
      ? "This package is still being prepared. Proposed tasks will appear here after the Lead Planner approves its plan. Open the package to continue setup."
      : statusFilter === "OPEN"
        ? selectedPackageResponsibility.openTaskCount === 0 &&
          selectedPackageResponsibility.deliverableCount === 0
          ? "No open tasks or deliverables are assigned to you in this package."
          : `No open tasks match this view. ${selectedPackageResponsibility.deliverableCount} deliverables are assigned to you in this package.`
        : "No completed tasks match this package."
    : packageFilter === "EVENT"
      ? `No ${statusFilter === "OPEN" ? "open" : "completed"} event-level work matches this view.`
      : statusFilter === "OPEN"
        ? "Assigned package tasks appear after the package plan is approved. Event tasks you create appear here immediately."
        : "Completed work for this event will appear here.";

  function handleTaskStatusSuccess(status: string) {
    setStatusFilter(status === "DONE" ? "COMPLETED" : "OPEN");
  }

  return (
    <DesignShell active="my-work">
      <PageContainer as="section" className="pb-10 pt-6 lg:pb-14">
        <PageHeader
          className="mb-6"
          description="See your package responsibilities separately from the tasks and deliverables assigned to you."
          title="My Work"
          actions={
            canCreateTask ? (
              <ActionButton
                onClick={() => setAddTaskOpen(true)}
                size="sm"
                type="button"
                variant="outline"
                icon={<Icon className="mr-1.5" name="Add" size={13} />}
                isLeftIconVisible
              >
                Add task
              </ActionButton>
            ) : null
          }
        />
        <AddTaskDialog
          eventId={eventId}
          members={members.data ?? []}
          onOpenChange={setAddTaskOpen}
          open={addTaskOpen}
        />

        {showPackageResponsibilities ? (
          <section
            aria-labelledby="package-responsibilities-heading"
            className="mb-8"
          >
            <h2
              className="m-0 text-lg font-semibold text-foreground"
              id="package-responsibilities-heading"
            >
              Package responsibilities
              {packageResponsibilities.length > 0
                ? ` (${packageResponsibilities.length})`
                : ""}
            </h2>

            {responsibilityQueryLoading ? (
              <div className="mt-4 overflow-hidden rounded-lg border border-border bg-surface p-4">
                <div className="grid grid-cols-[2fr_1fr_1.5fr_1.5fr] gap-5">
                  <LoadingSkeleton className="h-5 w-full" />
                  <LoadingSkeleton className="h-5 w-full" />
                  <LoadingSkeleton className="h-5 w-full" />
                  <LoadingSkeleton className="h-5 w-full" />
                  <LoadingSkeleton className="h-12 w-full" />
                  <LoadingSkeleton className="h-12 w-full" />
                  <LoadingSkeleton className="h-12 w-full" />
                  <LoadingSkeleton className="h-12 w-full" />
                </div>
              </div>
            ) : responsibilityQueryError ? (
              <InlineNotice
                className="mt-4"
                title="Package responsibilities could not be loaded"
                tone="warning"
                actions={
                  <ActionButton
                    type="button"
                    onClick={() =>
                      void Promise.all([
                        commercialWorkspace.refetch(),
                        eventTeam.refetch(),
                      ])
                    }
                    size="sm"
                    variant="outline"
                  >
                    Try again
                  </ActionButton>
                }
              >
                Your work queue is still available below.
              </InlineNotice>
            ) : packageResponsibilities.length > 0 ? (
              <div className="mt-4">
                <p className="m-0 mb-2 text-xs text-foreground-muted xl:hidden">
                  Scroll horizontally to see all assignment columns.
                </p>
                <RecordTable
                  className="min-w-[880px] table-fixed"
                  containerClassName="rounded-lg border-border bg-surface"
                >
                  <caption className="sr-only">
                    Your package roles and the people assigned to package tasks
                    and deliverables.
                  </caption>
                  <RecordTableHeader className="bg-surface-subtle text-foreground-muted">
                    <tr className="hover:bg-surface-subtle">
                      <RecordTableHeading
                        className="h-11 w-[32%] px-5 text-xs font-medium normal-case tracking-normal"
                        scope="col"
                      >
                        Package
                      </RecordTableHeading>
                      <RecordTableHeading
                        className="h-11 w-[16%] px-5 text-xs font-medium normal-case tracking-normal"
                        scope="col"
                      >
                        Your role
                      </RecordTableHeading>
                      <RecordTableHeading
                        className="h-11 w-[26%] px-5 text-xs font-medium normal-case tracking-normal"
                        scope="col"
                      >
                        Task assignees
                      </RecordTableHeading>
                      <RecordTableHeading
                        className="h-11 w-[26%] px-5 text-xs font-medium normal-case tracking-normal"
                        scope="col"
                      >
                        Deliverable owners
                      </RecordTableHeading>
                    </tr>
                  </RecordTableHeader>
                  <tbody>
                    {packageResponsibilities.map((responsibility) => {
                      const deliveryPackage = responsibility.deliveryPackage;
                      const packageTab =
                        deliveryPackage.deliverables.length > 0
                          ? "outputs"
                          : deliveryPackage.tasks.length > 0
                            ? "delivery"
                            : "overview";
                      const packageHref = eventId
                        ? `/events/${eventId}/coordination/packages/${deliveryPackage.id}?tab=${packageTab}`
                        : undefined;

                      return (
                        <tr
                          aria-disabled={!packageHref}
                          aria-label={`Open ${deliveryPackage.name} package`}
                          className="cursor-pointer border-b border-border/50 last:border-0 hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-disabled:cursor-not-allowed"
                          key={deliveryPackage.id}
                          onClick={() => {
                            if (packageHref) router.push(packageHref);
                          }}
                          onKeyDown={(event) => {
                            if (
                              packageHref &&
                              (event.key === "Enter" || event.key === " ")
                            ) {
                              event.preventDefault();
                              router.push(packageHref);
                            }
                          }}
                          tabIndex={packageHref ? 0 : -1}
                        >
                          <RecordTableCell
                            className="px-5 py-4"
                            role="rowheader"
                          >
                            <span className="block font-medium text-foreground">
                              {deliveryPackage.name}
                            </span>
                            {responsibility.member.responsibility.trim() ? (
                              <span className="mt-1 block text-xs text-foreground-muted">
                                {responsibility.member.responsibility.trim()}
                              </span>
                            ) : null}
                            {deliveryPackage.lifecycleStatus === "DRAFT" ||
                            deliveryPackage.lifecycleStatus === "PLANNED" ? (
                              <span className="mt-1 block text-xs text-foreground-muted">
                                Preparing package plan
                              </span>
                            ) : null}
                          </RecordTableCell>
                          <RecordTableCell className="px-5 py-4">
                            <StatusPill variant="secondary">
                              {
                                PACKAGE_TEAM_ROLE_LABELS[
                                  responsibility.member.role
                                ]
                              }
                            </StatusPill>
                          </RecordTableCell>
                          <RecordTableCell className="px-5 py-4">
                            <AssigneeList
                              assignments={responsibility.taskAssignees}
                            />
                          </RecordTableCell>
                          <RecordTableCell className="px-5 py-4">
                            <AssigneeList
                              assignments={responsibility.deliverableOwners}
                            />
                          </RecordTableCell>
                        </tr>
                      );
                    })}
                  </tbody>
                </RecordTable>
              </div>
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="work-items-heading">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2
                className="m-0 text-lg font-semibold text-foreground"
                id="work-items-heading"
              >
                Work items
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <SegmentedControl
                aria-label="Filter work by status"
                onValueChange={(value) => {
                  if (value === "OPEN" || value === "COMPLETED") {
                    setStatusFilter(value);
                  }
                }}
                type="single"
                value={statusFilter}
                variant="outline"
                size="sm"
              >
                <SegmentedControlOption value="OPEN">
                  Open ({openItems.length})
                </SegmentedControlOption>
                <SegmentedControlOption value="COMPLETED">
                  Completed ({completedItems.length})
                </SegmentedControlOption>
              </SegmentedControl>

              {packageOptions.length > 1 || hasEventLevelWork ? (
                <SelectControl
                  onValueChange={setPackageFilter}
                  value={packageFilter}
                >
                  <SelectControlTrigger
                    aria-label="Filter work by package"
                    className="w-52"
                    size="sm"
                    variant="surface"
                  >
                    <SelectControlValue placeholder="All packages" />
                  </SelectControlTrigger>
                  <SelectControlContent>
                    <SelectControlGroup>
                      <SelectControlItem value="ALL">
                        All packages
                      </SelectControlItem>
                      {packageOptions.map(([packageId, packageName]) => (
                        <SelectControlItem key={packageId} value={packageId}>
                          {packageName}
                        </SelectControlItem>
                      ))}
                      {hasEventLevelWork ? (
                        <SelectControlItem value="EVENT">
                          Event-level work
                        </SelectControlItem>
                      ) : null}
                    </SelectControlGroup>
                  </SelectControlContent>
                </SelectControl>
              ) : null}
            </div>
          </div>

          {myWork.isLoading ? (
            <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.4fr)]">
              <ContentPanel className="gap-3 p-4">
                <LoadingSkeleton className="h-4 w-24" />
                <LoadingSkeleton className="h-12 w-full" />
                <LoadingSkeleton className="h-12 w-full" />
              </ContentPanel>
              <ContentPanel className="gap-3 p-4">
                <LoadingSkeleton className="h-6 w-2/3" />
                <LoadingSkeleton className="h-20 w-full" />
              </ContentPanel>
            </div>
          ) : myWork.isError ? (
            <InlineNotice
              title="Work items could not be loaded"
              tone="danger"
              actions={
                <ActionButton
                  type="button"
                  onClick={() => void myWork.refetch()}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              }
            >
              Your package responsibilities are still shown above when
              available.
            </InlineNotice>
          ) : (
            <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.4fr)]">
              <ContentPanel className="gap-0 overflow-hidden p-0 py-0">
                <ContentPanelHeader className="gap-1 px-4 py-3">
                  <ContentPanelTitle>
                    {visibleItems.length}{" "}
                    {statusFilter === "OPEN" ? "open" : "completed"}
                  </ContentPanelTitle>
                  <ContentPanelDescription>
                    {workGroups.length}{" "}
                    {workGroups.length === 1 ? "group" : "groups"}
                  </ContentPanelDescription>
                </ContentPanelHeader>
                <ContentPanelBody className="px-0">
                  <ScrollableRegion className="max-h-[min(64vh,42rem)] px-2 pb-2">
                    {workGroups.length > 0 ? (
                      <DisclosureGroup
                        aria-label="Work grouped by package"
                        onValueChange={setOpenGroups}
                        type="multiple"
                        value={[...openGroups]}
                      >
                        {workGroups.map((group) => {
                          return (
                            <DisclosureItem
                              className="border-b-0"
                              key={group.id}
                              value={group.id}
                            >
                              <DisclosureTrigger
                                bare
                                className="group gap-3 rounded-md px-3 py-3 text-left hover:bg-surface-subtle focus-visible:ring-[3px] focus-visible:ring-ring/50"
                              >
                                <span className="flex min-w-0 flex-1 items-start gap-3">
                                  <Icon
                                    className="mt-0.5 shrink-0 text-foreground-muted"
                                    name={
                                      group.packageId
                                        ? "Briefcase"
                                        : "ClipboardText"
                                    }
                                    size={15}
                                  />
                                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                                    <span className="flex flex-wrap items-center gap-2">
                                      <span className="font-medium">
                                        {group.label}
                                      </span>
                                    </span>
                                    <span className="text-xs font-normal text-foreground-muted">
                                      {group.items.length}{" "}
                                      {statusFilter === "OPEN"
                                        ? "open"
                                        : "completed"}{" "}
                                      {group.items.length === 1
                                        ? "item"
                                        : "items"}
                                    </span>
                                  </span>
                                </span>
                                <Icon
                                  className="shrink-0 transition-transform group-data-[state=open]:rotate-180"
                                  name="ArrowDown2"
                                  size={15}
                                />
                              </DisclosureTrigger>
                              <DisclosureContent className="pb-2">
                                <div
                                  aria-label={`${group.label} work items`}
                                  className="flex flex-col gap-1"
                                  role="list"
                                >
                                  {group.items.map((item) => (
                                    <div key={item.id} role="listitem">
                                      <TaskCard
                                        contextLabel={
                                          item.contextType ===
                                          "DELIVERY_PACKAGE_TASK"
                                            ? undefined
                                            : workSourceLabel(
                                                item,
                                                packageNameById,
                                              )
                                        }
                                        item={item}
                                        onSelect={(next: TaskDto) =>
                                          setSelectedId(next.id)
                                        }
                                        selected={item.id === selectedId}
                                      />
                                    </div>
                                  ))}
                                </div>
                              </DisclosureContent>
                            </DisclosureItem>
                          );
                        })}
                      </DisclosureGroup>
                    ) : (
                      <EmptyState
                        align="center"
                        className="border-0 bg-transparent px-3 py-5"
                        illustration={<PlanningChecklistIllustration />}
                        title={
                          statusFilter === "OPEN"
                            ? "No open work"
                            : "No completed work"
                        }
                        description={emptyWorkDescription}
                        actions={
                          selectedPackageResponsibility && eventId ? (
                            <ActionButton
                              type="button"
                              href={`/events/${eventId}/coordination/packages/${selectedPackageResponsibility.deliveryPackage.id}`}
                              size="sm"
                              variant="outline"
                            >
                              Open package
                            </ActionButton>
                          ) : undefined
                        }
                      />
                    )}
                  </ScrollableRegion>
                </ContentPanelBody>
              </ContentPanel>

              {selectedItem && eventId ? (
                <div className="flex min-w-0 flex-col gap-4">
                  {selectedItem.itemType === "CLARIFICATION" ? (
                    <section className="rounded-lg border border-border bg-surface p-4">
                      <ClarificationQuestionsPanel
                        emptyMessage="This task is no longer available."
                        eventId={eventId}
                        issueIds={[selectedItem.contextId]}
                        showHeader={false}
                      />
                    </section>
                  ) : (
                    <AdHocTaskDetail
                      contextLabel={workSourceLabel(
                        selectedItem,
                        packageNameById,
                      )}
                      eventId={eventId}
                      item={selectedItem}
                      onStatusChangeSuccess={handleTaskStatusSuccess}
                      packageHref={
                        selectedItem.contextType === "DELIVERY_PACKAGE_TASK"
                          ? packageHref(eventId, selectedItem.parentContextId)
                          : undefined
                      }
                    />
                  )}
                  {messagesHref ? (
                    <section
                      aria-label="Discuss in Messages"
                      className="rounded-lg border border-border bg-surface p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="m-0 flex min-w-0 items-center gap-2 text-sm text-foreground">
                          <Icon
                            name="Sms"
                            size={14}
                            className="shrink-0 text-foreground-muted"
                          />
                          <span className="font-medium">
                            Questions about this task?
                          </span>
                          <span className="truncate text-foreground-muted">
                            Take it to the package conversation in Messages.
                          </span>
                        </p>
                        <ActionButton
                          href={messagesHref}
                          size="sm"
                          type="button"
                          variant="outline"
                          icon={<Icon name="ArrowRight2" size={13} />}
                          isRightIconVisible
                        >
                          Open Messages
                        </ActionButton>
                      </div>
                    </section>
                  ) : null}
                </div>
              ) : (
                <ContentPanel className="min-h-48 justify-center">
                  <EmptyState
                    className="border-0 bg-transparent"
                    illustration={<WorkItemSelectionIllustration />}
                    title="Select a work item"
                    description="Choose a task to see its details and available actions."
                  />
                </ContentPanel>
              )}
            </div>
          )}
        </section>
      </PageContainer>
    </DesignShell>
  );
}
