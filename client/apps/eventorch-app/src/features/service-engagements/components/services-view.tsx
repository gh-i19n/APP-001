"use client";

import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "@/features/event-workspace/hooks/use-planner-event";
import { useProcurementWorkspace } from "@/features/procurement/hooks/use-planning";
import { useSession } from "@/infrastructure/session/index";
import {
  canEventAction,
  canPackage,
  canSourceService,
} from "@eventorch/api/access/event-authorization";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { CollectionControls } from "@eventorch/ui/components/collection-controls";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { LoadingPlaceholder } from "@eventorch/ui/components/loading-placeholder";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { RecordFacts } from "@eventorch/ui/components/record-facts";
import { NeutralNoticeIllustration } from "@eventorch/ui/illustrations/neutral-notice-illustration";
import { cn } from "@eventorch/ui/lib/utils";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import {
  getCoordinatorLabel,
  getRegisterPhase,
  getRegisterStatusLabel,
  getServiceAction,
  isServiceHistory,
  REGISTER_PHASE_LABELS,
  type ServiceNeed,
} from "../utilities/service-register-model";
import { serviceWorkspaceHref } from "../utilities/service-register-navigation";
import { ServiceRegisterPackage } from "./service-register-package";

const VIEWS = ["ALL", "SOURCING", "DELIVERY", "HISTORY"] as const;
type RegisterView = (typeof VIEWS)[number];
function matchesView(need: ServiceNeed, view: RegisterView): boolean {
  const history = isServiceHistory(need);
  if (view === "HISTORY") return history;
  if (history) return false;
  const delivery = ["SECURED", "IN_DELIVERY", "DELIVERED"].includes(
    getRegisterPhase(need),
  );
  return view === "ALL" || (view === "DELIVERY" ? delivery : !delivery);
}

/** One event register owns discovery of service work across both sourcing routes. */
export function ServicesView() {
  const { eventId } = useParams<{ eventId: string }>();
  const pathname = usePathname();
  const parameters = useSearchParams();
  const workspace = useCoordinationCommercialWorkspace(eventId);
  const procurement = useProcurementWorkspace(eventId);
  const team = useEventTeamMembers(eventId);
  const authorization = useEventAuthorization(eventId);
  const { data: session } = useSession();
  const actor =
    authorization.data && !authorization.isError
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null;
  const canRead = canEventAction(actor, "VIEW_EVENT");
  const currentTeamMemberId = team.isError
    ? null
    : (team.data?.find((member) => member.userId === session?.user.id)?.id ??
      null);
  const teamById = new Map(
    (team.data ?? []).map((member) => [member.id, member.name]),
  );
  const packages = workspace.data?.packages ?? [];
  const rfpByService = new Map(
    (procurement.data?.rfps ?? []).map((rfp) => [rfp.serviceEngagementId, rfp]),
  );
  const sourcingUnavailable = procurement.isError || procurement.isLoading;
  const needs: ServiceNeed[] = packages.flatMap((deliveryPackage) =>
    deliveryPackage.serviceEngagements.map((engagement) => ({
      deliveryPackage,
      engagement,
      rfp: rfpByService.get(engagement.id) ?? null,
      sourcingUnavailable,
    })),
  );
  const requestedView = (parameters.get("view") ?? "ALL").toUpperCase();
  const view: RegisterView =
    VIEWS.find((value) => value === requestedView) ?? "ALL";
  const search = parameters.get("q") ?? "";
  const phase = parameters.get("phase") ?? "ALL";
  const packageFilter = parameters.get("package") ?? "ALL";
  const coordinator = parameters.get("coordinator") ?? "ALL";
  const actionFilter = parameters.get("action") ?? "ALL";
  const currency =
    workspace.data?.budget?.currency ??
    workspace.data?.guardrail?.currency ??
    "GBP";
  const actionFor = (need: ServiceNeed) =>
    getServiceAction(need, {
      canSource: canSourceService(
        actor,
        need.deliveryPackage,
        need.engagement,
        currentTeamMemberId,
      ),
      canApprove: actor?.role === "LEAD_PLANNER",
      canAccept: canPackage(
        actor,
        need.deliveryPackage,
        currentTeamMemberId,
        "ACCEPT_PACKAGE_OUTPUT",
      ),
      canEditDefinition:
        canPackage(
          actor,
          need.deliveryPackage,
          currentTeamMemberId,
          "MANAGE_ASSIGNED_DELIVERY",
        ) &&
        ["DRAFT", "PLANNED"].includes(need.deliveryPackage.lifecycleStatus),
    });
  const viewNeeds = needs.filter((need) => matchesView(need, view));
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const visibleNeeds = viewNeeds.filter((need) => {
    if (phase !== "ALL" && getRegisterPhase(need) !== phase) return false;
    if (packageFilter !== "ALL" && need.deliveryPackage.id !== packageFilter)
      return false;
    if (
      coordinator !== "ALL" &&
      (need.engagement.coordinatorPackageMemberId ?? "UNASSIGNED") !==
        coordinator
    )
      return false;
    if (actionFilter === "MINE" && !actionFor(need).needsAction) return false;
    if (
      actionFilter === "APPROVAL" &&
      getRegisterPhase(need) !== "AWAITING_APPROVAL"
    )
      return false;
    return (
      !normalizedSearch ||
      [
        need.engagement.name,
        need.engagement.brief,
        need.deliveryPackage.name,
        need.deliveryPackage.packageCode,
        getRegisterStatusLabel(need),
        getCoordinatorLabel(need, teamById, team.isLoading, team.isError),
      ].some((value) => value.toLocaleLowerCase().includes(normalizedSearch))
    );
  });
  const groups = packages
    .map((deliveryPackage) => ({
      deliveryPackage,
      needs: visibleNeeds.filter(
        (need) => need.deliveryPackage.id === deliveryPackage.id,
      ),
    }))
    .filter((group) => group.needs.length > 0);
  const firstNextStep = visibleNeeds
    .filter((need) => actionFor(need).needsAction)
    .sort((a, b) => {
      const priority = (need: ServiceNeed) => {
        const phase = getRegisterPhase(need);
        return phase === "AWAITING_APPROVAL"
          ? 0
          : phase === "NEEDS_REVISION"
            ? 1
            : phase === "DELIVERED"
              ? 2
              : 3;
      };
      const due = (need: ServiceNeed) =>
        ["TO_SOURCE", "IN_MARKET"].includes(getRegisterPhase(need))
          ? (need.rfp?.responseDeadline ??
            need.engagement.targetDeliveryDate ??
            "9999")
          : (need.engagement.targetDeliveryDate ?? "9999");
      return priority(a) - priority(b) || due(a).localeCompare(due(b));
    })[0];
  const workspaceHref = (need: ServiceNeed) =>
    canRead
      ? serviceWorkspaceHref(
          eventId,
          need.engagement.id,
          new URLSearchParams(parameters.toString()),
        )
      : null;
  const packageHref = (need: ServiceNeed) =>
    `/events/${eventId}/coordination/packages/${need.deliveryPackage.id}?tab=delivery&serviceId=${need.engagement.id}`;
  const actionHref = (need: ServiceNeed) =>
    actionFor(need).packageSetup ? packageHref(need) : workspaceHref(need);
  const changeFilters = (changes: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "ALL" || !value) next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    window.history.replaceState(
      null,
      "",
      query ? `${pathname}?${query}` : pathname,
    );
  };
  const clearFilters = () =>
    changeFilters({
      q: "",
      phase: "ALL",
      package: "ALL",
      coordinator: "ALL",
      action: "ALL",
    });
  const coordinatorOptions = Array.from(
    new Map(
      needs.map((need) => [
        need.engagement.coordinatorPackageMemberId ?? "UNASSIGNED",
        {
          value: need.engagement.coordinatorPackageMemberId ?? "UNASSIGNED",
          label: getCoordinatorLabel(
            need,
            teamById,
            team.isLoading,
            team.isError,
          ),
        },
      ]),
    ).values(),
  );
  const activeNeeds = needs.filter((need) => !isServiceHistory(need));
  const loading = workspace.isLoading;
  const retry = () => {
    void workspace.refetch();
    void procurement.refetch();
  };

  return (
    <DesignShell active="coordination">
      {() => (
        <PageContainer as="section" className={cn("pb-12 pt-8 lg:pb-16")}>
          <PageHeader
            title="Services & suppliers"
            actions={
              firstNextStep && !loading && !workspace.isError && canRead ? (
                <ActionButton
                  href={actionHref(firstNextStep) ?? undefined}
                  icon={<Icon name="Briefcase" size={16} />}
                  isLeftIconVisible
                  type="button"
                >
                  Next service action
                </ActionButton>
              ) : undefined
            }
          />
          {workspace.isError ? (
            <InlineNotice
              className={cn("mt-6")}
              title="Services could not be loaded"
              tone="danger"
              actions={
                <ActionButton
                  onClick={retry}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              }
            >
              Service information is unavailable. Retry to reload your records.
            </InlineNotice>
          ) : null}
          {!loading && !workspace.isError && procurement.isError ? (
            <InlineNotice
              className={cn("mt-4")}
              title="Sourcing status unavailable"
              tone="warning"
              actions={
                <ActionButton
                  onClick={() => void procurement.refetch()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Retry sourcing
                </ActionButton>
              }
            >
              Service details remain available. Supplier requests and their next
              actions cannot be confirmed until sourcing loads.
            </InlineNotice>
          ) : null}
          {team.isError || authorization.isError ? (
            <InlineNotice
              className={cn("mt-4")}
              title="Some access or assignment details could not load"
              tone="warning"
              actions={
                <ActionButton
                  onClick={() => {
                    void team.refetch();
                    void authorization.refetch();
                  }}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Retry details
                </ActionButton>
              }
            >
              Known service details remain visible. Actions appear only when
              your permission can be confirmed.
            </InlineNotice>
          ) : null}
          {loading ? (
            <LoadingPlaceholder label="Loading services and suppliers" />
          ) : null}
          {!loading && !workspace.isError && needs.length === 0 ? (
            <EmptyState
              className={cn("mt-6 rounded-lg bg-surface")}
              illustration={<NeutralNoticeIllustration />}
              title={
                packages.length === 0
                  ? "Start with a delivery package"
                  : "No service needs recorded"
              }
              description="Add a service inside its delivery package when outside support is needed. Its supplier and delivery journey will appear here."
              actions={
                <ActionButton
                  href={`/events/${eventId}/coordination/master-plan`}
                  type="button"
                  variant="outline"
                >
                  Open Master Plan
                </ActionButton>
              }
            />
          ) : null}
          {!loading && !workspace.isError && needs.length > 0 ? (
            <>
              <RecordFacts
                className={cn(
                  "mt-7 max-w-3xl grid-cols-3 gap-x-3 rounded-lg bg-surface-subtle p-5 sm:grid-cols-3",
                )}
                columns={3}
                facts={[
                  {
                    label: "Active services",
                    value: (
                      <NumericText>{String(activeNeeds.length)}</NumericText>
                    ),
                  },
                  {
                    label: "Awaiting approval",
                    value: (
                      <NumericText>
                        {sourcingUnavailable
                          ? "Unavailable"
                          : String(
                              activeNeeds.filter(
                                (need) =>
                                  getRegisterPhase(need) ===
                                  "AWAITING_APPROVAL",
                              ).length,
                            )}
                      </NumericText>
                    ),
                  },
                  {
                    label: "Awaiting acceptance",
                    value: (
                      <NumericText>
                        {String(
                          activeNeeds.filter(
                            (need) => getRegisterPhase(need) === "DELIVERED",
                          ).length,
                        )}
                      </NumericText>
                    ),
                  },
                ]}
              />
              <CollectionControls
                className={cn("mt-7")}
                label="Services"
                view={view}
                views={[
                  { value: "ALL", label: "All active" },
                  { value: "SOURCING", label: "Sourcing" },
                  { value: "DELIVERY", label: "Delivery" },
                  { value: "HISTORY", label: "History" },
                ].map((item) => ({
                  ...item,
                  count: needs.filter((need) =>
                    matchesView(need, item.value as RegisterView),
                  ).length,
                }))}
                onViewChange={(value) =>
                  changeFilters({ view: value, phase: "ALL" })
                }
                search={search}
                onSearchChange={(value) => changeFilters({ q: value })}
                searchPlaceholder="Search services or packages"
                filters={[
                  {
                    key: "action",
                    label: "Work queue",
                    value: actionFilter,
                    options: [
                      { value: "ALL", label: "All responsibilities" },
                      { value: "MINE", label: "Needs my action" },
                      { value: "APPROVAL", label: "Awaiting approval" },
                    ],
                    onChange: (value) => changeFilters({ action: value }),
                  },
                  {
                    key: "phase",
                    label: "Status",
                    value: phase,
                    options: [
                      { value: "ALL", label: "All statuses" },
                      ...Object.entries(REGISTER_PHASE_LABELS)
                        .filter(([value]) =>
                          viewNeeds.some(
                            (need) => getRegisterPhase(need) === value,
                          ),
                        )
                        .map(([value, label]) => ({ value, label })),
                    ],
                    onChange: (value) => changeFilters({ phase: value }),
                  },
                  {
                    key: "package",
                    label: "Package",
                    value: packageFilter,
                    options: [
                      { value: "ALL", label: "All packages" },
                      ...packages.map((item) => ({
                        value: item.id,
                        label: item.name,
                      })),
                    ],
                    onChange: (value) => changeFilters({ package: value }),
                  },
                  {
                    key: "coordinator",
                    label: "Coordinator",
                    value: coordinator,
                    options: [
                      { value: "ALL", label: "All coordinators" },
                      ...coordinatorOptions,
                    ],
                    onChange: (value) => changeFilters({ coordinator: value }),
                  },
                ]}
              />
              <div
                className={cn(
                  "mt-4 flex flex-wrap items-center justify-between gap-3",
                )}
              >
                <p
                  aria-live="polite"
                  className={cn("m-0 text-xs text-foreground-muted")}
                >
                  {visibleNeeds.length}{" "}
                  {visibleNeeds.length === 1 ? "service" : "services"} shown
                  {view === "HISTORY"
                    ? " · Completed and archived records"
                    : " · Grouped by package"}
                </p>
                {search ||
                phase !== "ALL" ||
                packageFilter !== "ALL" ||
                coordinator !== "ALL" ||
                actionFilter !== "ALL" ? (
                  <ActionButton
                    onClick={clearFilters}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Clear filters
                  </ActionButton>
                ) : null}
              </div>
              {groups.length === 0 ? (
                <EmptyState
                  className={cn("mt-6")}
                  illustration={
                    !search ? <NeutralNoticeIllustration /> : undefined
                  }
                  title={
                    view === "HISTORY"
                      ? "No history in this view"
                      : "No services in this view"
                  }
                  description="Choose another view or clear your filters to find the service you need."
                  actions={
                    <ActionButton
                      onClick={() =>
                        changeFilters({
                          view: activeNeeds.length === 0 ? "HISTORY" : "ALL",
                          q: "",
                          phase: "ALL",
                          package: "ALL",
                          coordinator: "ALL",
                          action: "ALL",
                        })
                      }
                      type="button"
                      variant="outline"
                    >
                      {activeNeeds.length === 0
                        ? "Show service history"
                        : "Show all active services"}
                    </ActionButton>
                  }
                />
              ) : (
                groups.map((group) => {
                  const owner = group.deliveryPackage.packageTeam.find(
                    (member) => member.role === "ACCOUNTABLE",
                  );
                  return (
                    <ServiceRegisterPackage
                      key={group.deliveryPackage.id}
                      currency={currency}
                      deliveryPackage={group.deliveryPackage}
                      masterPlanHref={`/events/${eventId}/coordination/master-plan?packageId=${group.deliveryPackage.id}`}
                      needs={group.needs}
                      ownerName={
                        owner
                          ? (teamById.get(owner.teamMemberId) ?? null)
                          : null
                      }
                      workspaceHref={workspaceHref}
                      packageHref={packageHref}
                      actionFor={actionFor}
                      teamById={teamById}
                      teamLoading={team.isLoading}
                      teamError={team.isError}
                      search={normalizedSearch}
                    />
                  );
                })
              )}
            </>
          ) : null}
        </PageContainer>
      )}
    </DesignShell>
  );
}
