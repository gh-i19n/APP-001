"use client";

import {
  CreateDeliveryPackageDialog,
  type DeliveryPackageDraft,
} from "@/features/delivery-packages/components/create-delivery-package-dialog";
import { DeliveryPackageBlueprintPanel } from "@/features/delivery-packages/components/delivery-package-blueprint-panel";
import { DeliveryPackageBoard } from "@/features/delivery-packages/components/delivery-package-board";
import { DependencySetupFlow } from "@/features/delivery-packages/components/dependency-setup-flow";
import {
  useApplyDeliveryPackageTemplateMutation,
  useCoordinationCommercialWorkspace,
  useCoordinationDependencyReview,
} from "@/features/delivery-packages/hooks/use-planning";
import { dependencyReviewState } from "../utilities/dependency-review-state";
import { readinessActionCopy } from "@/features/delivery-packages/utilities/package-readiness-action";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useEventAuthorization,
  useEventTeamMembers,
  usePlannerEventBlueprint,
  useStageReadiness,
} from "@/features/event-workspace/hooks/use-planner-event";
import {
  resolveStageStates,
  stageStatusFor,
} from "@/features/event-workspace/utilities/event-navigation";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type {
  CommercialPosition,
  DeliveryPackage,
  PackageSubmissionCheck,
} from "@eventorch/api/contracts/coordination-commercial";
import type { PlanningReadinessCheck } from "@eventorch/api/contracts/corporate-planning";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { ActionFailedIllustration } from "@eventorch/ui/illustrations/action-failed-illustration";
import { AttentionNeededIllustration } from "@eventorch/ui/illustrations/attention-needed-illustration";
import { EmptyReviewQueueIllustration } from "@eventorch/ui/illustrations/empty-review-queue-illustration";
import { InformationIllustration } from "@eventorch/ui/illustrations/information-illustration";
import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  SegmentedControl,
  SegmentedControlOption,
} from "@eventorch/ui/components/workflow-controls";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useEffect, useState } from "react";

interface PackageLeadAttentionState {
  readonly label: string;
  readonly detail: string;
  readonly tab: PackageSubmissionCheck["tab"] | "dependencies";
  readonly variant: "danger" | "warning" | "info" | "success";
  readonly actionLabel: string;
}

/** Resolves the next relevant update for one package's accountable lead. */
function packageLeadAttentionState(
  deliveryPackage: DeliveryPackage,
): PackageLeadAttentionState | null {
  if (deliveryPackage.reviewFeedback) {
    return {
      label: "Changes requested",
      detail: deliveryPackage.reviewFeedback,
      tab: "overview",
      variant: "danger",
      actionLabel: "Review requested changes",
    };
  }

  if (deliveryPackage.lifecycleStatus === "DRAFT") {
    const nextCheck = deliveryPackage.submissionReadiness?.checks.find(
      (check) => !check.complete,
    );
    if (!deliveryPackage.submissionReadiness) {
      return {
        label: "Readiness unavailable",
        detail:
          "Package readiness could not be loaded. Open the package to check again.",
        tab: "overview",
        variant: "warning",
        actionLabel: "Open package",
      };
    }
    if (nextCheck) {
      const action = readinessActionCopy(nextCheck, false);
      return {
        label: "Needs attention",
        detail: `${action.label}: ${action.detail}`,
        tab: nextCheck.tab,
        variant: "warning",
        actionLabel: action.actionLabel ?? "Continue package planning",
      };
    }
    return {
      label: "Ready to submit",
      detail: "Your package plan is ready for Lead Planner review.",
      tab: "overview",
      variant: "success",
      actionLabel: "Open package",
    };
  }

  if (deliveryPackage.lifecycleStatus === "PLANNED") {
    return {
      label: "Submitted for review",
      detail: "The Lead Planner is reviewing your package plan.",
      tab: "overview",
      variant: "info",
      actionLabel: "View package",
    };
  }

  if (
    deliveryPackage.lifecycleStatus === "READY" &&
    deliveryPackage.submissionReadiness?.readyToSubmit === false
  ) {
    const nextCheck = deliveryPackage.submissionReadiness.checks.find(
      (check) => !check.complete,
    );
    return {
      label: "Approved package needs an update",
      detail: `${nextCheck?.label ?? "Current readiness checks"}: ${nextCheck?.detail ?? "Review the package readiness."} The Package Lead can reopen this package, address the issue, and resubmit it for approval.`,
      tab: nextCheck?.tab ?? "overview",
      variant: "warning",
      actionLabel: "Review package",
    };
  }

  if (deliveryPackage.attention.state === "BLOCKED") {
    return {
      label: "Blocked",
      detail: deliveryPackage.attention.nextAction,
      tab: "outputs",
      variant: "danger",
      actionLabel: "Review delivery work",
    };
  }
  if (deliveryPackage.attention.state === "NEEDS_ATTENTION") {
    const actionTab = deliveryPackage.attention.nextActionTab ?? "outputs";
    return {
      label:
        actionTab === "dependencies"
          ? "Dependency owner needed"
          : actionTab === "decisions"
            ? "Overdue decision"
            : "Needs attention",
      detail: deliveryPackage.attention.nextAction,
      tab: actionTab,
      variant: "warning",
      actionLabel:
        actionTab === "dependencies"
          ? "Review dependencies"
          : actionTab === "decisions"
            ? "Review overdue decision"
            : "Review delivery work",
    };
  }
  if (deliveryPackage.attention.state === "IN_PROGRESS") {
    return {
      label: "In progress",
      detail: deliveryPackage.attention.nextAction,
      tab: "outputs",
      variant: "info",
      actionLabel: "View delivery work",
    };
  }
  return null;
}

function PackageLeadAttentionPanel({
  eventId,
  items,
}: {
  readonly eventId: string;
  readonly items: readonly {
    deliveryPackage: DeliveryPackage;
    nextStep: PackageLeadAttentionState;
  }[];
}) {
  return (
    <section
      aria-labelledby="package-lead-attention-heading"
      className={cn(
        "mt-7 flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-primary-subtle p-6",
      )}
    >
      <div className={cn("flex items-start gap-3")}>
        <span
          aria-hidden="true"
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-md bg-surface text-foreground-muted",
          )}
        >
          <Icon name="TaskSquare" size={16} />
        </span>
        <div>
          <h2
            className={cn(
              "m-0 text-xl font-semibold tracking-tight text-foreground",
            )}
            id="package-lead-attention-heading"
          >
            Your package attention
          </h2>
          <p className={cn("m-0 mt-1 text-sm font-light")}>
            Updates and next steps for the package or packages you lead.
          </p>
        </div>
      </div>
      <div className={cn("grid gap-3")}>
        {items.map(({ deliveryPackage, nextStep }) => (
          <article
            className={cn("min-w-0 rounded-lg bg-surface p-4")}
            key={deliveryPackage.id}
          >
            <div
              className={cn("flex flex-wrap items-start justify-between gap-3")}
            >
              <h3
                className={cn(
                  "m-0 min-w-0 flex-1 text-sm font-semibold text-foreground",
                )}
              >
                {deliveryPackage.name}
              </h3>
              <StatusPill variant={nextStep.variant}>
                {nextStep.label}
              </StatusPill>
            </div>
            <p className={cn("m-0 mt-2 text-sm text-foreground-muted")}>
              {nextStep.detail}
            </p>
            <ActionButton
              type="button"
              className={cn("mt-3")}
              href={
                nextStep.tab === "dependencies"
                  ? `/events/${eventId}/coordination/timeline`
                  : `/events/${eventId}/coordination/packages/${deliveryPackage.id}?tab=${nextStep.tab}`
              }
              size="sm"
              variant="outline"
            >
              {nextStep.actionLabel}
            </ActionButton>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Formats a commercial projection with the event's own currency. */
function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

const readinessActions: Readonly<Record<string, string>> = {
  DELIVERY_PACKAGES_DEFINED: "Define delivery packages",
  PACKAGE_ACCOUNTABILITY_COMPLETE: "Assign a lead to each package",
  PACKAGE_DEFINITION_COMPLETE: "Complete package scope and timing",
  PACKAGE_OUTPUTS_DEFINED:
    "Define package deliverables and acceptance criteria",
  PACKAGE_OUTPUT_DATES_DEFINED: "Set deliverable due dates",
  PACKAGE_OUTPUTS_OWNED: "Assign deliverable owners",
  EXTERNAL_ENGAGEMENTS_DEFINED: "Plan external service engagements",
  SERVICE_COORDINATION_OWNED: "Assign service coordinators",
  SERVICE_DATES_DEFINED: "Set service ready-by dates inside package windows",
  PACKAGE_COST_PLAN_FUNDED: "Agree package spending limits",
  SERVICE_COSTS_ESTIMATED: "Estimate supplier requirements",
  COMMERCIAL_BASELINE_WITHIN_AUTHORITY: "Bring the forecast within budget",
  CRITICAL_DECISIONS_RESOLVED: "Resolve open planning decisions",
  COORDINATION_TASKS_OWNED: "Assign task owners and due dates",
  PACKAGE_SUBMISSIONS_COMPLETE: "Complete and submit draft package plans",
  PACKAGE_REVIEWS_COMPLETE: "Review submitted package plans",
};

function readinessAction(check: PlanningReadinessCheck): string {
  return readinessActions[check.code] ?? check.label;
}

interface CommercialControlProps {
  readonly currency: string;
  readonly isLoading: boolean;
  readonly position?: CommercialPosition | null;
  readonly columns?: "two" | "four";
}

/** Presents the event budget as a compact summary or four standalone measures. */
function CommercialControl({
  currency,
  isLoading,
  position,
  columns = "two",
}: CommercialControlProps) {
  const entries: Record<
    "authorised" | "available" | "allocated" | "committed",
    {
      readonly icon: AnyIconName;
      readonly label: string;
      readonly value: number | null | undefined;
    }
  > = {
    authorised: {
      icon: "WalletMoney",
      label: "Authorised",
      value: position?.authorised,
    },
    available: {
      icon: "MoneyTime",
      label: "Available to plan",
      value: position?.availableToAllocate,
    },
    allocated: {
      icon: "Briefcase",
      label: "Allocated to packages",
      value: position?.allocated,
    },
    committed: {
      icon: "DocumentText",
      label: "Committed",
      value: position?.committed,
    },
  };
  const displayedEntries = [
    entries.authorised,
    entries.available,
    entries.allocated,
    entries.committed,
  ];
  return (
    <section
      aria-label="Commercial control"
      className={cn(
        "mt-7 grid gap-4 sm:grid-cols-2",
        columns === "four" ? "lg:grid-cols-4" : "lg:grid-cols-2",
      )}
    >
      {displayedEntries.map((entry) => (
        <dl
          className={cn(
            "flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5",
          )}
          key={entry.label}
        >
          <div className={cn("flex items-center gap-3")}>
            <span
              aria-hidden="true"
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted",
              )}
            >
              <Icon name={entry.icon} size={16} />
            </span>
            <dt className={cn("min-w-0 text-sm text-foreground-muted")}>
              {entry.label}
            </dt>
          </div>
          {isLoading ? (
            <LoadingSkeleton className={cn("mt-6 h-6 w-32")} />
          ) : (
            <dd
              className={cn(
                "mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground",
              )}
            >
              {entry.value == null ? (
                <span aria-label="Amount unavailable">Unavailable</span>
              ) : (
                <NumericText>{formatMoney(entry.value, currency)}</NumericText>
              )}
            </dd>
          )}
        </dl>
      ))}
    </section>
  );
}

/**
 * Coordination mission control. It rolls approved Concept intent into owned,
 * costed delivery packages and routes detailed execution into each package's
 * persistent workspace.
 */
export function MasterPlanView() {
  const params = useParams<{ readonly eventId?: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const packageLayout =
    searchParams.get("layout") === "cards" ? "cards" : "table";
  const changePackageLayout = (layout: string) => {
    if (layout !== "cards" && layout !== "table") return;
    const next = new URLSearchParams(searchParams.toString());
    if (layout === "cards") next.set("layout", "cards");
    else next.delete("layout");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const workspaceQuery = useCoordinationCommercialWorkspace(eventId);
  const readiness = useStageReadiness(eventId, "COORDINATION");
  const blueprint = usePlannerEventBlueprint(eventId);
  const teamQuery = useEventTeamMembers(eventId ?? "");
  const authorization = useEventAuthorization(eventId);
  const { data: session } = useSession();
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const canGovernCoordination = canEventAction(actor, "GOVERN_COORDINATION");
  const canApprovePlan = canEventAction(actor, "APPROVE_PLAN");
  const applyTemplate = useApplyDeliveryPackageTemplateMutation(eventId);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showFinished, setShowFinished] = useState(false);
  const [dependencySetupOpen, setDependencySetupOpen] = useState(false);
  const [completedTemplatePackageId, setCompletedTemplatePackageId] = useState<
    string | null
  >(null);
  const [packageDraft, setPackageDraft] = useState<DeliveryPackageDraft | null>(
    null,
  );
  const workspace = workspaceQuery.isError ? undefined : workspaceQuery.data;
  const activePackages =
    workspace?.packages.filter(
      (item) =>
        item.lifecycleStatus !== "CANCELLED" &&
        item.lifecycleStatus !== "CLOSED",
    ) ?? [];
  const activePackageIds = new Set(activePackages.map((item) => item.id));
  const activeServiceIds = new Set(
    activePackages.flatMap((item) =>
      item.serviceEngagements.map((service) => service.id),
    ),
  );
  const currentTeamMemberId =
    teamQuery.data?.find((member) => member.userId === session?.user.id)?.id ??
    null;
  const currentPackageLeadPackages = currentTeamMemberId
    ? activePackages.filter((deliveryPackage) =>
        deliveryPackage.packageTeam.some(
          (member) =>
            member.teamMemberId === currentTeamMemberId &&
            member.role === "ACCOUNTABLE",
        ),
      )
    : [];
  const visibleBlockedPackages = (
    canApprovePlan ? activePackages : currentPackageLeadPackages
  ).filter(
    (deliveryPackage) =>
      deliveryPackage.health === "BLOCKED" ||
      deliveryPackage.attention.blockedTasks > 0,
  );
  const finishedPackages =
    workspace?.packages.filter((item) => item.lifecycleStatus === "CLOSED") ??
    [];
  const archivedPackages =
    workspace?.packages.filter(
      (item) => item.lifecycleStatus === "CANCELLED",
    ) ?? [];
  const readinessChecks =
    readiness.data?.groups.flatMap((group) => group.checks) ?? [];
  const outstandingReadinessChecks = readinessChecks.filter(
    (check) => !check.complete,
  );
  const attentionSummaryChecks = outstandingReadinessChecks.filter(
    (check) => check.code !== "RISK_CANDIDATES_REVIEWED",
  );
  const visibleOutstandingChecks = attentionSummaryChecks.slice(0, 2);
  const stageStates = blueprint.data?.stageStates
    ? resolveStageStates(blueprint.data.stageStates, blueprint.data.status)
    : null;
  const conceptComplete =
    stageStates !== null &&
    stageStatusFor(stageStates, "concept") === "COMPLETE";
  const coordinationStatus =
    stageStates === null ? null : stageStatusFor(stageStates, "coordination");
  const coordinationComplete =
    coordinationStatus === "COMPLETE" || readiness.data?.status === "COMPLETE";
  const currentPackageLeadAttentionItems = currentPackageLeadPackages.flatMap(
    (deliveryPackage) => {
      const nextStep = packageLeadAttentionState(deliveryPackage);
      return nextStep ? [{ deliveryPackage, nextStep }] : [];
    },
  );
  const canCreatePackage =
    conceptComplete &&
    (coordinationStatus === "IN_PROGRESS" ||
      coordinationStatus === "READY_FOR_GATE") &&
    !readiness.isError &&
    Boolean(readiness.data) &&
    canGovernCoordination &&
    Boolean(workspace?.guardrail?.confirmedAt);
  const showLeadPlannerPanel = canApprovePlan && activePackages.length > 0;
  const showPackageAttentionPanel =
    !canApprovePlan &&
    Boolean(eventId) &&
    currentPackageLeadAttentionItems.length > 0;
  const showAttentionPanel = showLeadPlannerPanel || showPackageAttentionPanel;
  const currency =
    workspace?.budget?.currency ?? workspace?.guardrail?.currency ?? "GBP";
  const dependencySetupStatus = workspace?.plan?.dependencySetupStatus;
  const canManageDependencies = canEventAction(actor, "MANAGE_DEPENDENCIES");
  const dependencyReview = useCoordinationDependencyReview(
    eventId,
    canManageDependencies && dependencySetupStatus === "AI_REVIEW",
  );
  const reviewPresentation = dependencyReviewState(dependencyReview.data);

  const allActivePackagePlansApproved =
    activePackages.length > 0 &&
    activePackages.every(
      (item) => !["DRAFT", "PLANNED"].includes(item.lifecycleStatus),
    );
  const hasDependencyRecords =
    (workspace?.dependencies.some(
      (item) =>
        activePackageIds.has(item.predecessorPackageId) &&
        activePackageIds.has(item.successorPackageId),
    ) ??
      false) ||
    (workspace?.serviceDependencies.some(
      (item) =>
        activeServiceIds.has(item.predecessorServiceId) &&
        activeServiceIds.has(item.successorServiceId),
    ) ??
      false);

  useEffect(() => {
    if (
      allActivePackagePlansApproved &&
      canManageDependencies &&
      dependencySetupStatus === "NOT_STARTED" &&
      !hasDependencyRecords
    ) {
      setDependencySetupOpen(true);
    }
  }, [
    allActivePackagePlansApproved,
    canManageDependencies,
    dependencySetupStatus,
    hasDependencyRecords,
  ]);

  return (
    <DesignShell active="coordination">
      {() => (
        <PageContainer as="section" className={cn("pb-12 pt-8 lg:pb-16")}>
          <PageHeader
            actions={
              <>
                {eventId ? (
                  <ActionButton
                    type="button"
                    href={`/events/${eventId}/coordination/timeline`}
                    icon={<Icon name="Diagram" size={14} />}
                    isLeftIconVisible
                    variant="primaryOutline"
                  >
                    Timeline & dependencies
                  </ActionButton>
                ) : null}
                {activePackages.length && canCreatePackage ? (
                  <ActionButton
                    type="button"
                    icon={<Icon name="Add" size={14} />}
                    isLeftIconVisible
                    onClick={() => setTemplatesOpen(true)}
                    variant={
                      activePackages.length ? "primaryOutline" : "primary"
                    }
                  >
                    Add package
                  </ActionButton>
                ) : null}
              </>
            }
            description={
              coordinationComplete
                ? "This approved package plan is the baseline for Control. Review changes, open event risks, and supplier progress there."
                : stageStates !== null && !conceptComplete
                  ? "Approve the Concept and open Coordination before creating delivery packages."
                  : canApprovePlan
                    ? null
                    : currentPackageLeadPackages.length > 0
                      ? "Track the next steps for the package you lead and open its workspace to continue."
                      : "Review delivery packages and their current status."
            }
            title={
              coordinationComplete
                ? "Approved delivery plan"
                : stageStates !== null && !conceptComplete
                  ? "Delivery planning starts after Concept approval"
                  : "Coordination plan"
            }
          />

          {allActivePackagePlansApproved &&
          canManageDependencies &&
          dependencySetupStatus &&
          dependencySetupStatus !== "COMPLETED" &&
          !hasDependencyRecords ? (
            <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface-subtle p-5">
              <div className="flex min-w-0 items-start gap-3">
                <Icon
                  className="mt-0.5 shrink-0 text-primary"
                  name="Diagram"
                  size={18}
                />
                <div className="min-w-0">
                  <h2 className="m-0 text-sm font-semibold text-foreground">
                    {dependencySetupStatus === "AI_REVIEW"
                      ? dependencyReview.isError
                        ? "Dependency review could not be loaded"
                        : reviewPresentation.title
                      : dependencySetupStatus === "IN_PROGRESS"
                        ? "Dependency setup is in progress"
                        : "Connect the approved delivery plans"}
                  </h2>
                  <p className="mb-0 mt-1 text-sm text-foreground-muted">
                    {dependencySetupStatus === "AI_REVIEW"
                      ? dependencyReview.isError
                        ? "Open the editor to retry. Your saved links are unchanged."
                        : reviewPresentation.message
                      : dependencySetupStatus === "IN_PROGRESS"
                        ? "Continue adding the package and service links that help the teams work in sequence."
                        : "Show what must happen first across packages and services, or set the links yourself."}
                  </p>
                </div>
              </div>
              <ActionButton
                type="button"
                onClick={() => setDependencySetupOpen(true)}
              >
                {dependencySetupStatus === "AI_REVIEW"
                  ? "Set up dependencies"
                  : dependencySetupStatus === "IN_PROGRESS"
                    ? "Continue setup"
                    : "Set up dependencies"}
              </ActionButton>
            </section>
          ) : null}

          {eventId && workspace && dependencySetupStatus ? (
            <DependencySetupFlow
              eventId={eventId}
              open={dependencySetupOpen}
              packages={activePackages}
              dependencies={workspace.dependencies.filter(
                (item) =>
                  activePackageIds.has(item.predecessorPackageId) &&
                  activePackageIds.has(item.successorPackageId),
              )}
              serviceDependencies={workspace.serviceDependencies.filter(
                (item) =>
                  activeServiceIds.has(item.predecessorServiceId) &&
                  activeServiceIds.has(item.successorServiceId),
              )}
              status={dependencySetupStatus}
              onOpenChange={setDependencySetupOpen}
            />
          ) : null}

          {workspaceQuery.isError ? (
            <InlineNotice
              className={cn("mt-6")}
              title="Master Plan could not be loaded"
              tone="danger"
            >
              <div
                className={cn(
                  "mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted",
                )}
              >
                <span>
                  We could not retrieve the current package and commercial
                  position.
                </span>
                <ActionButton
                  type="button"
                  onClick={() => void workspaceQuery.refetch()}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}

          {canApprovePlan && (readiness.isError || blueprint.isError) ? (
            <InlineNotice
              className={cn("mt-6")}
              title="Planning status is unavailable"
              tone="danger"
            >
              <div
                className={cn(
                  "mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted",
                )}
              >
                <span>
                  Package changes are paused until the current stage can be
                  checked.
                </span>
                <ActionButton
                  type="button"
                  onClick={() => {
                    void readiness.refetch();
                    void blueprint.refetch();
                  }}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}

          {!canApprovePlan && teamQuery.isError ? (
            <InlineNotice
              className={cn("mt-6")}
              title="Your package assignment could not be loaded"
              tone="danger"
            >
              <div
                className={cn(
                  "mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted",
                )}
              >
                <span>
                  Try loading the planning team again to see package updates
                  assigned to you.
                </span>
                <ActionButton
                  type="button"
                  onClick={() => void teamQuery.refetch()}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}

          {!workspace?.guardrail?.confirmedAt &&
          !workspaceQuery.isLoading &&
          !workspaceQuery.isError ? (
            <InlineNotice
              className={cn("mt-6")}
              title="Commercial authority is required"
              tone="warning"
              actions={
                eventId ? (
                  <ActionButton
                    type="button"
                    href={`/events/${eventId}/concept/commercial`}
                    size="sm"
                    variant="outline"
                  >
                    Open Budget Estimate
                  </ActionButton>
                ) : null
              }
            >
              Confirm the client target and maximum budget before allocating
              money to delivery packages.
            </InlineNotice>
          ) : null}
          <section
            className={cn("grid gap-4", showAttentionPanel && "lg:grid-cols-2")}
          >
            <CommercialControl
              currency={currency}
              isLoading={workspaceQuery.isLoading}
              position={workspace?.position}
              columns={showAttentionPanel ? "two" : "four"}
            />
            {showLeadPlannerPanel ? (
              <section
                aria-labelledby="coordination-next-steps-heading"
                className={cn(
                  "@container/plan-status mt-7 flex flex-col justify-center gap-5 rounded-xl border border-border bg-primary-subtle p-6",
                )}
              >
                <div
                  className={cn(
                    "flex flex-col-reverse gap-5 @sm/plan-status:flex-row @sm/plan-status:items-center",
                  )}
                >
                  <div
                    className={cn(
                      "flex min-h-0 min-w-0 flex-1 flex-col justify-center",
                    )}
                  >
                    <h2
                      className={cn(
                        "m-0 text-xl font-semibold tracking-tight text-foreground",
                      )}
                      id="coordination-next-steps-heading"
                    >
                      <NumericText>
                        {coordinationComplete
                          ? "Follow delivery progress"
                          : readiness.isError
                            ? "Plan checks could not be loaded"
                            : readiness.isLoading || !readiness.data
                              ? "Checking plan progress"
                              : readiness.data.ready
                                ? "Ready for Lead Planner approval"
                                : `${outstandingReadinessChecks.length} checks need attention`}
                      </NumericText>
                    </h2>
                    <p className={cn("m-0 mt-2 text-sm font-light")}>
                      {coordinationComplete
                        ? "Check for plan changes or delays and review supplier updates in the Control Centre."
                        : readiness.isError
                          ? "Try loading the checklist again before making an approval decision."
                          : readiness.isLoading || !readiness.data
                            ? "Checking package plans, supplier needs, handoffs, and budget."
                            : readiness.data.ready
                              ? canApprovePlan
                                ? "All required checks are complete. Review the checklist before approving the baseline."
                                : "All required checks are complete. A Lead Planner can approve the baseline."
                              : "Resolve the outstanding checks before the delivery plan can be approved."}
                    </p>
                  </div>
                  <div
                    aria-hidden="true"
                    className={cn(
                      "size-24 shrink-0 self-start @sm/plan-status:size-28 @sm/plan-status:self-center",
                    )}
                  >
                    {coordinationComplete ? (
                      <InformationIllustration className={cn("size-full")} />
                    ) : readiness.isError ? (
                      <ActionFailedIllustration className={cn("size-full")} />
                    ) : readiness.isLoading || !readiness.data ? (
                      <InformationIllustration className={cn("size-full")} />
                    ) : readiness.data.ready ? (
                      <EmptyReviewQueueIllustration
                        className={cn("size-full")}
                      />
                    ) : (
                      <AttentionNeededIllustration
                        className={cn("size-full")}
                      />
                    )}
                  </div>
                </div>
                {!coordinationComplete &&
                !readiness.isError &&
                !readiness.isLoading &&
                visibleOutstandingChecks.length > 0 ? (
                  <ul className={cn("m-0 grid list-none gap-3 p-0")}>
                    {visibleOutstandingChecks.map((check) => (
                      <li
                        className={cn("flex items-center gap-2.5")}
                        key={check.code}
                      >
                        <Icon
                          className={cn(
                            "shrink-0",
                            check.severity === "BLOCKER"
                              ? "text-danger"
                              : "text-warning",
                          )}
                          name={
                            check.severity === "BLOCKER" ? "Danger" : "Warning2"
                          }
                          size={16}
                        />
                        <span
                          className={cn("text-sm font-medium text-foreground")}
                        >
                          {readinessAction(check)}
                        </span>
                      </li>
                    ))}
                    {attentionSummaryChecks.length >
                    visibleOutstandingChecks.length ? (
                      <li className={cn("text-sm text-foreground-muted")}>
                        {attentionSummaryChecks.length -
                          visibleOutstandingChecks.length}{" "}
                        more checks are listed in the review checklist.
                      </li>
                    ) : null}
                  </ul>
                ) : null}
                <div>
                  <ActionButton
                    type="button"
                    className={cn("w-fit")}
                    href={
                      coordinationComplete
                        ? `/events/${eventId}/control/centre`
                        : `/events/${eventId}/coordination/readiness`
                    }
                    icon={
                      <Icon
                        name={
                          coordinationComplete ? "ArrowRight2" : "TaskSquare"
                        }
                        size={14}
                      />
                    }
                    isLeftIconVisible
                    variant="primary"
                  >
                    {coordinationComplete
                      ? "Open Control Centre"
                      : canApprovePlan
                        ? "Review checklist"
                        : "View checklist"}
                  </ActionButton>
                </div>
              </section>
            ) : null}
            {showPackageAttentionPanel && eventId ? (
              <PackageLeadAttentionPanel
                eventId={eventId}
                items={currentPackageLeadAttentionItems}
              />
            ) : null}
          </section>

          {!coordinationComplete &&
          visibleBlockedPackages.length > 0 &&
          eventId ? (
            <InlineNotice
              className={cn("mt-5")}
              title={`${visibleBlockedPackages.length} ${visibleBlockedPackages.length === 1 ? "package has" : "packages have"} blocked work`}
              tone="warning"
              actions={
                <ActionButton
                  type="button"
                  href={`/events/${eventId}/coordination/packages/${visibleBlockedPackages[0].id}?tab=outputs`}
                  size="sm"
                  variant="outline"
                >
                  Review delivery work
                </ActionButton>
              }
            >
              Packages or tasks marked Blocked appear here for follow-up. They
              do not count as unfinished plan checks.
            </InlineNotice>
          ) : null}

          {!workspaceQuery.isError ? (
            <section className={cn("mt-10")}>
              {completedTemplatePackageId && eventId ? (
                <InlineNotice
                  className={cn("mb-6")}
                  title="Package setup completed"
                  tone="success"
                >
                  <div
                    className={cn(
                      "mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted",
                    )}
                  >
                    <span>Missing template records have been added.</span>
                    <ActionButton
                      type="button"
                      href={`/events/${eventId}/coordination/packages/${completedTemplatePackageId}`}
                      size="sm"
                      variant="outline"
                    >
                      Open package
                    </ActionButton>
                  </div>
                </InlineNotice>
              ) : null}
              <div
                className={cn("flex flex-wrap items-end justify-between gap-3")}
              >
                <div>
                  <h2
                    className={cn(
                      "m-0 text-xl font-semibold tracking-tight text-foreground",
                    )}
                  >
                    {coordinationComplete
                      ? "Approved package plan"
                      : "Delivery packages"}
                  </h2>
                  {/* The package count is data, so NumericText sets its digits in
                    tabular mono; the fallback copy has no numerals and passes
                    through untouched. */}
                  <p className={cn("m-0 mt-1 text-sm font-light")}>
                    <NumericText>
                      {activePackages.length
                        ? `${activePackages.length} package${activePackages.length === 1 ? "" : "s"} with detailed tasks, outputs, and supplier needs inside each package.`
                        : "Start with a recommended package or define an outcome from the approved Concept."}
                    </NumericText>
                  </p>
                </div>
                {activePackages.length ||
                finishedPackages.length ||
                archivedPackages.length ? (
                  <SegmentedControl
                    aria-label="Package layout"
                    onValueChange={changePackageLayout}
                    size="sm"
                    type="single"
                    value={packageLayout}
                    variant="outline"
                  >
                    <SegmentedControlOption
                      aria-label="Card layout"
                      className="gap-2 px-3"
                      value="cards"
                    >
                      <Icon name="Element3" size={14} />
                      <span>Cards</span>
                    </SegmentedControlOption>
                    <SegmentedControlOption
                      aria-label="Table layout"
                      className="gap-2 px-3"
                      value="table"
                    >
                      <Icon name="FileSpreadsheet" size={14} />
                      <span>Table</span>
                    </SegmentedControlOption>
                  </SegmentedControl>
                ) : null}
              </div>
              <DeliveryPackageBoard
                eventId={eventId}
                initialPackageId={searchParams.get("packageId")}
                isLoading={workspaceQuery.isLoading}
                packages={activePackages}
                currency={currency}
                coordinationComplete={coordinationComplete}
                layout={packageLayout}
                teamMembers={teamQuery.data ?? []}
                canCreate={canCreatePackage}
                emptyDescription={
                  !conceptComplete && stageStates !== null
                    ? "Approve the Concept and open Coordination to start the delivery plan."
                    : coordinationComplete
                      ? "There are no active packages in this approved plan. Review finished and archived packages below."
                      : readiness.isError || blueprint.isError
                        ? "The current planning status is unavailable. Try again above before adding a package."
                        : undefined
                }
                onCreate={() => setTemplatesOpen(true)}
              />
            </section>
          ) : null}

          {finishedPackages.length ? (
            <section className={cn("mt-8")}>
              <div className={cn("flex items-center justify-between gap-3")}>
                <h2 className={cn("m-0 text-sm font-semibold text-foreground")}>
                  Finished packages
                </h2>
                <ActionButton
                  type="button"
                  onClick={() => setShowFinished((current) => !current)}
                  size="sm"
                  variant="outline"
                >
                  <NumericText>
                    {`${showFinished ? "Hide" : "Show"} finished (${finishedPackages.length})`}
                  </NumericText>
                </ActionButton>
              </div>
              {showFinished ? (
                <DeliveryPackageBoard
                  finished
                  canCreate={false}
                  currency={currency}
                  eventId={eventId}
                  isLoading={false}
                  layout={packageLayout}
                  packages={finishedPackages}
                  teamMembers={teamQuery.data ?? []}
                  onCreate={() => undefined}
                />
              ) : null}
            </section>
          ) : null}

          {archivedPackages.length ? (
            <section className={cn("mt-8")}>
              <div className={cn("flex items-center justify-between gap-3")}>
                <div>
                  <h2
                    className={cn("m-0 text-sm font-semibold text-foreground")}
                  >
                    Archived packages
                  </h2>
                  <p className={cn("m-0 mt-1 text-xs font-light")}>
                    Cancelled packages retain their planning and commercial
                    history.
                  </p>
                </div>
                <ActionButton
                  type="button"
                  onClick={() => setShowArchived((current) => !current)}
                  size="sm"
                  variant="outline"
                >
                  <NumericText>
                    {`${showArchived ? "Hide" : "Show"} archived (${archivedPackages.length})`}
                  </NumericText>
                </ActionButton>
              </div>
              {showArchived ? (
                <DeliveryPackageBoard
                  archived
                  canCreate={false}
                  eventId={eventId}
                  isLoading={workspaceQuery.isLoading}
                  layout={packageLayout}
                  packages={archivedPackages}
                  teamMembers={teamQuery.data ?? []}
                  onCreate={() => undefined}
                />
              ) : null}
            </section>
          ) : null}

          <DeliveryPackageBlueprintPanel
            eventId={eventId ?? ""}
            open={templatesOpen}
            isCompleting={applyTemplate.isPending}
            packages={activePackages}
            onCreateCustom={() => {
              setTemplatesOpen(false);
              setPackageDraft(null);
              setCreateOpen(true);
            }}
            onCompleteBlueprint={(packageId, draft) => {
              applyTemplate.mutate(
                {
                  packageId,
                  contents: {
                    budgetPurposes: draft.budgetPurposes,
                    providerServices: draft.providerServices,
                    deliverables: draft.deliverables,
                    tasks: draft.tasks,
                  },
                },
                {
                  onSuccess: () => {
                    setTemplatesOpen(false);
                    setCompletedTemplatePackageId(packageId);
                  },
                  onError: (error) =>
                    feedback.error(error, "Unable to complete package setup."),
                },
              );
            }}
            onSelectBlueprint={(draft) => {
              setTemplatesOpen(false);
              setPackageDraft(draft);
              setCreateOpen(true);
            }}
            onOpenChange={setTemplatesOpen}
          />

          {eventId ? (
            <CreateDeliveryPackageDialog
              eventId={eventId}
              currency={currency}
              initialDraft={packageDraft}
              open={createOpen}
              teamMembers={teamQuery.data ?? []}
              teamLoading={teamQuery.isLoading}
              teamError={teamQuery.isError}
              onRetryTeam={() => void teamQuery.refetch()}
              onOpenChange={(next) => {
                setCreateOpen(next);
                if (!next) setPackageDraft(null);
              }}
            />
          ) : null}
        </PageContainer>
      )}
    </DesignShell>
  );
}
