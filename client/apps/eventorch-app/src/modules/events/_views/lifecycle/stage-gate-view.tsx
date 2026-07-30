"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button/index";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { useParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useCompleteStageMutation,
  useMarkStageReadyMutation,
  usePlannerEventBlueprint,
  useStageReadiness,
  useStartStageMutation,
  useEventAuthorization,
} from "../../hooks/use-planner-event";
import {
  eventStageNavigation,
  resolveStageStates,
  stageStatusFor,
  type EventStageSlug,
} from "../../lib/event-navigation";
import type { StageStatus } from "../../types/orchestration";
import { DesignShell } from "../dashboards/shared/design-shell";
import { canEventAction } from "../../lib/event-authorization";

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
}

const statusLabels: Record<StageStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  READY_FOR_GATE: "Ready for review",
  COMPLETE: "Complete",
};

const statusBadgeClasses: Record<StageStatus, string> = {
  NOT_STARTED: "border-rule bg-eo-card text-ink-5",
  IN_PROGRESS: "border-accent/30 bg-accent-tint text-accent",
  READY_FOR_GATE: "border-accent bg-accent text-paper",
  COMPLETE: "border-ink bg-ink text-paper",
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
}: StageGateViewProperties) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const stageNavigation = eventStageNavigation(stage);
  const blueprint = usePlannerEventBlueprint(eventId);
  const authorization = useEventAuthorization(eventId);
  const canManageLifecycle = canEventAction(
    authorization.data ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions } : null,
    "MANAGE_LIFECYCLE",
  );
  const readiness = useStageReadiness(eventId, stageNavigation.stage);
  const startStage = useStartStageMutation();
  const markReady = useMarkStageReadyMutation();
  const completeStage = useCompleteStageMutation();
  const [gateError, setGateError] = useState<string | null>(null);

  const stageStates = resolveStageStates(
    blueprint.data?.stageStates ?? null,
    blueprint.data?.status ?? null,
  );
  const status = readiness.data?.status ?? stageStatusFor(stageStates, stage);
  const evaluated = readiness.data?.evaluated ?? false;
  const ready = readiness.data?.ready ?? false;
  const groups = readiness.data?.groups ?? [];
  const isMutating =
    startStage.isPending || markReady.isPending || completeStage.isPending;

  const runTransition = (
    mutation: typeof startStage | typeof markReady | typeof completeStage,
    failureMessage: string,
  ) => {
    if (!eventId) return;
    setGateError(null);
    mutation.mutate(
      { eventId, stage: stageNavigation.stage },
      {
        onError: (error) =>
          setGateError(getApiErrorMessage(error, failureMessage)),
      },
    );
  };

  return (
    <DesignShell active={stage}>
      <section className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          {stageNavigation.label}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="m-0 font-serif text-3xl font-semibold text-ink">
            {title}
          </h1>
          <Badge className={statusBadgeClasses[status]} variant="outline">
            {statusLabels[status]}
          </Badge>
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          {description}
        </p>
        {gateOwner ? (
          <p className="mt-1 text-xs text-ink-5">Waiting on: {gateOwner}</p>
        ) : null}

        {gateError ? (
          <p className="mt-4 text-sm text-danger">{gateError}</p>
        ) : null}

        {showLifecycleControls ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {!canManageLifecycle && status !== "COMPLETE" ? (
            <p className="m-0 text-xs text-ink-4">Lifecycle progression is managed by the Lead Planner.</p>
            ) : null}
            {canManageLifecycle && status === "NOT_STARTED" ? (
            <MainButton
              disabled={!eventId || isMutating}
              onClick={() =>
                runTransition(startStage, "Unable to start the stage.")
              }
              size="sm"
            >
              Start {stageNavigation.label}
            </MainButton>
            ) : null}
            {canManageLifecycle && status === "IN_PROGRESS" ? (
            <MainButton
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
            </MainButton>
            ) : null}
            {canManageLifecycle && (status === "IN_PROGRESS" || status === "READY_FOR_GATE") ? (
            <MainButton
              disabled={!eventId || isMutating || (evaluated && !ready)}
              onClick={() =>
                runTransition(completeStage, "Unable to complete the stage.")
              }
              size="sm"
            >
              Complete {stageNavigation.label}
            </MainButton>
            ) : null}
            {status === "COMPLETE" ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-ink-3">
              <Icon className="text-accent" name="CheckCircle2" size={15} />
              This stage is complete.
            </span>
            ) : null}
          </div>
        ) : null}

        {gatePanel ? <div className="mt-6">{gatePanel}</div> : null}

        <div className="mt-8">
          {readiness.isLoading ? (
            <Skeleton className="h-40 w-full rounded-lg" />
          ) : evaluated ? (
            <div className="space-y-4">
              {groups.map((group) => (
                <Card
                  className="border border-rule-2 bg-eo-card"
                  key={group.code}
                >
                  <CardHeader>
                    <CardTitle className="text-sm font-semibold text-ink">
                      {group.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="m-0 list-none space-y-2 p-0">
                      {group.checks.map((check) => (
                        <li className="flex items-start gap-2" key={check.code}>
                          <Icon
                            className={
                              check.complete ? "text-accent" : "text-ink-5"
                            }
                            name={check.complete ? "CheckCircle2" : "Circle"}
                            size={15}
                          />
                          <span className="min-w-0">
                            <span className="block text-sm text-ink">
                              {check.label}
                              {check.severity === "BLOCKER" &&
                              !check.complete ? (
                                <span className="ml-2 text-xs font-medium uppercase tracking-wider text-danger">
                                  Required
                                </span>
                              ) : null}
                            </span>
                            {check.detail ? (
                              <span className="block text-xs text-ink-4">
                                {check.detail}
                              </span>
                            ) : null}
                            {!check.complete && check.route ? (
                              <MainButton
                                className="mt-1 h-auto px-0 py-0 text-xs text-accent shadow-none hover:bg-transparent hover:text-accent"
                                href={check.route}
                                size="link"
                                variant="link"
                              >
                                Review
                              </MainButton>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border border-rule-2 bg-eo-card">
              <CardContent className="flex items-start gap-3 pt-6">
                <Icon className="mt-0.5 text-ink-5" name="Info" size={16} />
                <p className="m-0 text-sm leading-relaxed text-ink-4">
                  This stage is reviewed manually — there&apos;s no automatic
                  checklist for it yet. Confirm everything looks right, then
                  mark it complete.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </section>
    </DesignShell>
  );
}
