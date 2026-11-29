"use client";

import { useCoordinationControlHandoverMutation } from "@/features/delivery-packages/hooks/use-planning";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useCompleteStageMutation,
  useEventAuthorization,
  useMarkStageReadyMutation,
  usePlannerEventBlueprint,
  useStageReadiness,
  useStartStageMutation,
} from "@/features/event-workspace/hooks/use-planner-event";
import {
  eventStageNavigation,
  resolveStageStates,
  stageStatusFor,
  type EventStageSlug,
} from "@/features/event-workspace/utilities/event-navigation";
import { feedback } from "@/infrastructure/services/feedback";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type { StageStatus } from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode } from "react";

interface StageGateViewProperties {
  readonly stage: EventStageSlug;
  readonly title: string;
  readonly description: string;
  /** Who this stage is waiting on next — omit for self-directed stages with no external reviewer. */
  readonly gateOwner?: string;
  /** Optional gate-specific panel rendered above the readiness checklist. */
  readonly gatePanel?: ReactNode;
  /** Hides generic lifecycle controls when a domain gate owns the journey. */
  readonly showLifecycleControls?: boolean;
  readonly gateCheckPending?: boolean;
}

const statusLabels: Record<StageStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  READY_FOR_GATE: "Ready for review",
  COMPLETE: "Complete",
};

const statusBadgeClasses: Record<StageStatus, string> = {
  NOT_STARTED: "border-border bg-surface text-foreground-muted",
  IN_PROGRESS: "border-primary/30 bg-primary-subtle text-primary",
  READY_FOR_GATE: "border-primary bg-primary text-surface",
  COMPLETE: "border-foreground bg-foreground text-surface",
};

/**
 * Generic lifecycle stage gate: shows the stage status, the canonical
 * readiness evaluation when the stage has an engine, and the gate actions
 * backed by the stage lifecycle endpoints.
 */
export function StageGateView({
  stage,
  title,
  description,
  gateOwner,
  gatePanel,
  showLifecycleControls = true,
  gateCheckPending = false,
}: StageGateViewProperties) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const stageNavigation = eventStageNavigation(stage);
  const router = useRouter();
  const handover = useCoordinationControlHandoverMutation(eventId);
  const blueprint = usePlannerEventBlueprint(eventId);
  const authorization = useEventAuthorization(eventId);
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const canManageLifecycle = canEventAction(actor, "MANAGE_LIFECYCLE");
  const canApprovePlan = canEventAction(actor, "APPROVE_PLAN");
  const readiness = useStageReadiness(eventId, stageNavigation.stage);
  const startStage = useStartStageMutation();
  const markReady = useMarkStageReadyMutation();
  const completeStage = useCompleteStageMutation();

  const stageStates = resolveStageStates(
    blueprint.data?.stageStates ?? null,
    blueprint.data?.status ?? null,
  );
  const status = readiness.data?.status ?? stageStatusFor(stageStates, stage);
  const coordinationIsComplete =
    stage === "coordination" && status === "COMPLETE";
  const evaluated = readiness.data?.evaluated ?? false;
  const ready = readiness.data?.ready ?? false;
  const groups = readiness.data?.groups ?? [];
  const isMutating =
    startStage.isPending ||
    markReady.isPending ||
    completeStage.isPending ||
    handover.isPending;

  const runTransition = (
    mutation: typeof startStage | typeof markReady | typeof completeStage,
    failureMessage: string,
  ) => {
    if (!eventId) return;
    mutation.mutate(
      { eventId, stage: stageNavigation.stage },
      {
        onSuccess: () => feedback.success(`${stageNavigation.label} updated`),
        onError: (error) => feedback.error(error, failureMessage),
      },
    );
  };

  return (
    <DesignShell active={stage}>
      <PageContainer as="section" className="pb-14 pt-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          {stageNavigation.label}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="m-0 font-sans text-3xl font-semibold text-foreground">
            {title}
          </h1>
          <StatusPill className={statusBadgeClasses[status]} variant="outline">
            {statusLabels[status]}
          </StatusPill>
        </div>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted">
          {coordinationIsComplete
            ? "The approved Coordination baseline is now controlled. Review current changes, risks and exceptions in Control."
            : description}
        </p>
        {gateOwner ? (
          <p className="mt-1 text-xs text-foreground-muted">
            Waiting on: {gateOwner}
          </p>
        ) : null}

        {showLifecycleControls && stage !== "coordination" ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {!canManageLifecycle && status !== "COMPLETE" ? (
              <p className="m-0 text-xs text-foreground-muted">
                Lifecycle progression is managed by the Lead Planner.
              </p>
            ) : null}
            {canManageLifecycle && status === "NOT_STARTED" ? (
              <ActionButton
                type="button"
                disabled={!eventId || isMutating}
                onClick={() =>
                  runTransition(startStage, "Unable to start the stage.")
                }
                size="sm"
              >
                Start {stageNavigation.label}
              </ActionButton>
            ) : null}
            {canManageLifecycle && status === "IN_PROGRESS" ? (
              <ActionButton
                type="button"
                disabled={!eventId || isMutating || (evaluated && !ready)}
                onClick={() =>
                  runTransition(
                    markReady,
                    "Unable to mark this stage as ready.",
                  )
                }
                size="sm"
                variant="outline"
              >
                Mark as ready
              </ActionButton>
            ) : null}
            {canManageLifecycle &&
            (status === "IN_PROGRESS" || status === "READY_FOR_GATE") ? (
              <ActionButton
                type="button"
                disabled={
                  !eventId ||
                  isMutating ||
                  readiness.isLoading ||
                  readiness.isError ||
                  (evaluated && !ready)
                }
                onClick={() =>
                  runTransition(completeStage, "Unable to complete the stage.")
                }
                size="sm"
              >
                <Icon name="TickCircle" size={15} />
                Complete {stageNavigation.label}
              </ActionButton>
            ) : null}
            {status === "COMPLETE" ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-foreground-muted">
                <Icon className="text-primary" name="TickCircle" size={15} />
                This stage is complete.
              </span>
            ) : null}
          </div>
        ) : null}

        {gatePanel && !coordinationIsComplete ? (
          <div className="mt-6">{gatePanel}</div>
        ) : null}

        <div className="mt-8">
          {coordinationIsComplete ? (
            <ContentPanel className="border border-border bg-surface">
              <ContentPanelBody className="flex flex-wrap items-center justify-between gap-4 pt-6">
                <div className="flex max-w-2xl items-start gap-3">
                  <Icon
                    className="mt-0.5 text-primary"
                    name="TickCircle"
                    size={16}
                  />
                  <div>
                    <p className="m-0 text-sm font-semibold text-foreground">
                      Coordination baseline approved
                    </p>
                    <p className="m-0 mt-1 text-sm text-foreground-muted">
                      Package work can continue, but any change from the
                      approved plan is reviewed and resolved in Control.
                    </p>
                  </div>
                </div>
                <ActionButton
                  type="button"
                  href={
                    eventId ? `/events/${eventId}/control/centre` : undefined
                  }
                  icon={<Icon name="ArrowRight2" size={14} />}
                  isRightIconVisible
                >
                  Open Control Centre
                </ActionButton>
              </ContentPanelBody>
            </ContentPanel>
          ) : readiness.isLoading ? (
            <LoadingSkeleton className="h-40 w-full rounded-lg" />
          ) : readiness.isError ? (
            <InlineNotice title="Readiness could not be loaded" tone="danger">
              <div className="flex flex-wrap items-center gap-3 text-sm text-foreground-muted">
                <span>
                  Refresh the checklist before continuing. Approval stays
                  unavailable until the current checks load.
                </span>
                <ActionButton
                  type="button"
                  onClick={() => void readiness.refetch()}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : evaluated ? (
            <div className="space-y-4">
              {groups.map((group) => (
                <ContentPanel
                  className="border border-border bg-surface"
                  key={group.code}
                >
                  <ContentPanelHeader>
                    <ContentPanelTitle className="text-sm font-semibold text-foreground">
                      {group.label}
                    </ContentPanelTitle>
                  </ContentPanelHeader>
                  <ContentPanelBody>
                    <ul className="m-0 list-none space-y-2 p-0">
                      {group.checks.map((check) => (
                        <li className="flex items-start gap-2" key={check.code}>
                          <Icon
                            className={
                              check.complete
                                ? "text-primary"
                                : "text-foreground-muted"
                            }
                            name={
                              check.complete ? "TickCircle" : "RecordCircle"
                            }
                            size={15}
                          />
                          <span className="min-w-0">
                            <span className="block text-sm text-foreground">
                              {check.label}
                              {check.severity === "BLOCKER" &&
                              !check.complete ? (
                                <span className="ml-2 text-xs font-medium text-danger">
                                  Required
                                </span>
                              ) : null}
                            </span>
                            {check.detail ? (
                              <span className="block text-xs text-foreground-muted">
                                {check.detail}
                              </span>
                            ) : null}
                            {!check.complete && check.route ? (
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                {eventId &&
                                stage === "coordination" &&
                                check.references.some(
                                  (reference) =>
                                    reference.type === "DELIVERY_PACKAGE",
                                ) ? (
                                  check.references
                                    .filter(
                                      (reference) =>
                                        reference.type === "DELIVERY_PACKAGE",
                                    )
                                    .map((reference) => {
                                      const tab =
                                        check.route?.match(
                                          /[?&]tab=([^&]+)/,
                                        )?.[1];
                                      const href = `/events/${eventId}/coordination/packages/${encodeURIComponent(reference.id)}${tab ? `?tab=${tab}` : ""}`;
                                      return (
                                        <ActionButton
                                          type="button"
                                          className="h-auto px-0 py-0 text-xs text-primary shadow-none hover:bg-transparent hover:text-primary"
                                          href={href}
                                          key={reference.id}
                                          size="link"
                                          variant="link"
                                        >
                                          Open {reference.label}
                                        </ActionButton>
                                      );
                                    })
                                ) : (
                                  <ActionButton
                                    type="button"
                                    className="h-auto px-0 py-0 text-xs text-primary shadow-none hover:bg-transparent hover:text-primary"
                                    href={check.route}
                                    size="link"
                                    variant="link"
                                  >
                                    Review
                                  </ActionButton>
                                )}
                              </div>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </ContentPanelBody>
                </ContentPanel>
              ))}
            </div>
          ) : (
            <ContentPanel className="border border-border bg-surface">
              <ContentPanelBody className="flex items-start gap-3 pt-6">
                <Icon
                  className="mt-0.5 text-foreground-muted"
                  name="Info"
                  size={16}
                />
                <p className="m-0 text-sm leading-relaxed text-foreground-muted">
                  This stage is reviewed manually — there&apos;s no automatic
                  checklist for it yet. Confirm everything looks right, then
                  mark it complete.
                </p>
              </ContentPanelBody>
            </ContentPanel>
          )}
        </div>
        {showLifecycleControls &&
        stage === "coordination" &&
        status !== "COMPLETE" ? (
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-6">
            {!canApprovePlan ? (
              <p className="m-0 text-xs text-foreground-muted">
                Final approval is completed by the Lead Planner.
              </p>
            ) : null}
            {canApprovePlan &&
            (status === "IN_PROGRESS" || status === "READY_FOR_GATE") ? (
              <ActionButton
                type="button"
                disabled={
                  !eventId ||
                  isMutating ||
                  readiness.isLoading ||
                  readiness.isError ||
                  gateCheckPending ||
                  !ready
                }
                onClick={() =>
                  handover.mutate(undefined, {
                    onSuccess: () =>
                      router.push(`/events/${eventId}/control/centre`),
                    onError: (error) =>
                      feedback.error(error, "Unable to move to Control."),
                  })
                }
                size="sm"
              >
                <Icon name="TickCircle" size={15} />
                Approve plan and move to Control
              </ActionButton>
            ) : null}
          </div>
        ) : null}
      </PageContainer>
    </DesignShell>
  );
}
