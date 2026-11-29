"use client";

import { StageGateView } from "@/features/event-workspace/components/stage-gate-view";
import {
  useEventAuthorization,
  useEventRiskActions,
} from "@/features/event-workspace/hooks/use-planner-event";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function CoordinationReadinessView() {
  const { eventId } = useParams<{ eventId: string }>();
  const authorization = useEventAuthorization(eventId);
  const riskActions = useEventRiskActions(eventId);
  const scannedEvent = useRef<string | null>(null);
  const [scanState, setScanState] = useState<
    "idle" | "pending" | "complete" | "error"
  >("idle");
  const canManageRisks = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "MANAGE_RISKS",
  );

  const scanRisks = () => {
    setScanState("pending");
    void riskActions.analyze
      .mutateAsync(undefined)
      .then(() => setScanState("complete"))
      .catch(() => setScanState("error"));
  };

  useEffect(() => {
    if (!eventId || !canManageRisks || scannedEvent.current === eventId) return;
    scannedEvent.current = eventId;
    scanRisks();
    // The mutation is intentionally run once when this event's review becomes available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageRisks, eventId]);

  return (
    <StageGateView
      description="Resolve the remaining planning requirements, then approve the delivery baseline and move the event into Control."
      gateCheckPending={canManageRisks && scanState !== "complete"}
      gatePanel={
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
            <div>
              <p className="m-0 text-sm font-semibold">
                Review risks before approval
              </p>
              <p className="m-0 mt-1 text-xs text-foreground-muted">
                Review possible delivery issues, assign owners, and plan
                responses before approving the baseline.
              </p>
              {canManageRisks && scanState === "pending" ? (
                <p className="m-0 mt-2 text-xs text-foreground-muted">
                  Checking current risk signals…
                </p>
              ) : null}
              {canManageRisks && scanState === "error" ? (
                <p className="m-0 mt-2 text-xs text-danger">
                  Risk signals could not be checked. Retry before approving.
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {canManageRisks && scanState === "error" ? (
                <ActionButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={scanRisks}
                >
                  Retry check
                </ActionButton>
              ) : null}
              <ActionButton
                type="button"
                href={`/events/${eventId}/coordination/risks`}
                size="sm"
                variant="outline"
                icon={<Icon name="Danger" size={14} />}
                isLeftIconVisible
              >
                Review risks
              </ActionButton>
            </div>
          </div>
          <ol
            aria-label="Coordination review sequence"
            className="m-0 grid list-none gap-3 p-0 md:grid-cols-3"
          >
            <li className="rounded-lg border border-border bg-surface p-4">
              <Icon className="text-primary" name="Briefcase" size={16} />
              <p className="m-0 mt-3 text-sm font-semibold">
                1. Package Leads prepare
              </p>
              <p className="m-0 mt-1 text-xs text-foreground-muted">
                Scope, people, dates, outputs, suppliers and funding are
                complete.
              </p>
            </li>
            <li className="rounded-lg border border-border bg-surface p-4">
              <Icon className="text-primary" name="TaskSquare" size={16} />
              <p className="m-0 mt-3 text-sm font-semibold">
                2. Lead Planner reviews
              </p>
              <p className="m-0 mt-1 text-xs text-foreground-muted">
                Package plans, shared dates and dependencies work together.
              </p>
            </li>
            <li className="rounded-lg border border-border bg-surface p-4">
              <Icon className="text-primary" name="TickCircle" size={16} />
              <p className="m-0 mt-3 text-sm font-semibold">
                3. Lead Planner approves
              </p>
              <p className="m-0 mt-1 text-xs text-foreground-muted">
                One approved baseline is created and Control begins.
              </p>
            </li>
          </ol>
        </div>
      }
      stage="coordination"
      title="Readiness"
    />
  );
}
