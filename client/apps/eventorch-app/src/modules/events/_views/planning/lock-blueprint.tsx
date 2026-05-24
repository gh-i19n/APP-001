"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Checkbox } from "@eventorch/ui/components/checkbox";
import { Label } from "@eventorch/ui/components/label";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import {
  useLockPlanningSnapshotMutation,
  usePlanningSnapshot,
} from "../../hooks/use-planning-snapshot";
import type {
  PlanReadinessRuleType,
  PlanningSnapshot,
} from "../../types/planning-snapshot";
import { PlanningStatusPanel } from "./planning-status-panel";

interface CriterionItem {
  readonly id: PlanReadinessRuleType;
  readonly label: string;
  readonly detail: string;
  readonly passed: boolean;
}

const ruleOrder: readonly PlanReadinessRuleType[] = [
  "EVENT_BRIEF_COMPLETE",
  "AT_LEAST_ONE_PLANNED_SERVICE",
  "DEPENDENCY_GRAPH_VALID",
  "BUDGET_WITHIN_PLAN",
  "PLANNER_APPROVED",
];

const ruleLabels: Record<PlanReadinessRuleType, string> = {
  EVENT_BRIEF_COMPLETE: "Event brief complete",
  AT_LEAST_ONE_PLANNED_SERVICE: "At least one planned service",
  DEPENDENCY_GRAPH_VALID: "Dependency graph valid",
  BUDGET_WITHIN_PLAN: "Budget within plan",
  PLANNER_APPROVED: "Planner approved",
};

const ruleSuccessDetails: Record<PlanReadinessRuleType, string> = {
  EVENT_BRIEF_COMPLETE:
    "Event type, date, venue, attendees, and planning budget are set.",
  AT_LEAST_ONE_PLANNED_SERVICE: "The plan has at least one planned service.",
  DEPENDENCY_GRAPH_VALID:
    "Dependency graph is acyclic and every edge has a reason.",
  BUDGET_WITHIN_PLAN:
    "Planning budget is set and planned spend fits inside it.",
  PLANNER_APPROVED:
    "Planner approval is captured when the plan is locked.",
};

function buildCriteria(
  snapshot: PlanningSnapshot | undefined,
  approvalGesture: boolean,
): readonly CriterionItem[] {
  if (!snapshot) {
    return ruleOrder.map((rule) => ({
      id: rule,
      label: ruleLabels[rule],
      detail: "Loading plan readiness…",
      passed: false,
    }));
  }

  const reasonByRule = new Map(
    snapshot.lockReadiness.reasons
      .filter((reason) => reason.ruleType !== null)
      .map((reason) => [reason.ruleType as PlanReadinessRuleType, reason]),
  );

  return ruleOrder.map((rule) => {
    const reason = reasonByRule.get(rule);
    if (rule === "PLANNER_APPROVED") {
      const isLocked = snapshot.lockReadiness.status === "LOCKED";
      const passed = isLocked || approvalGesture;
      return {
        id: rule,
        label: ruleLabels[rule],
        detail: passed
          ? approvalGesture && !isLocked
            ? "Approval ready. Press Lock plan to confirm."
            : ruleSuccessDetails[rule]
          : reason?.message ?? "Approve the plan to lock.",
        passed,
      };
    }
    return {
      id: rule,
      label: ruleLabels[rule],
      detail: reason ? reason.message : ruleSuccessDetails[rule],
      passed: reason === undefined,
    };
  });
}

function ApprovalGate({
  approvalGesture,
  canApprove,
  disabled,
  isLocking,
  onApprovalChange,
  onLockPlan,
}: {
  readonly approvalGesture: boolean;
  readonly canApprove: boolean;
  readonly disabled: boolean;
  readonly isLocking: boolean;
  readonly onApprovalChange: (next: boolean) => void;
  readonly onLockPlan: () => void;
}) {
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-foreground">
        Planner approval
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Confirm the plan is ready, then lock it to hand off for coordination.
      </p>
      <div className="mt-4 flex items-start gap-3 rounded-md border border-border bg-muted/20 p-4">
        <Checkbox
          checked={approvalGesture}
          disabled={!canApprove || isLocking}
          id="planner-approval-gesture"
          onCheckedChange={(value) => onApprovalChange(value === true)}
        />
        <Label
          className="cursor-pointer text-sm text-foreground"
          htmlFor="planner-approval-gesture"
        >
          I confirm this plan is ready to lock and hand off to coordination.
          {!canApprove ? (
            <span className="mt-1 block text-xs text-muted-foreground">
              Resolve the remaining handoff criteria before approving.
            </span>
          ) : null}
        </Label>
      </div>
      <Button
        className="mt-4"
        disabled={disabled || isLocking || !approvalGesture}
        onClick={onLockPlan}
        size="sm"
        variant="primary"
      >
        <Icon name="CheckCircle2" size={16} />
        {isLocking ? "Locking plan" : "Approve and lock"}
      </Button>
    </Card>
  );
}

export function LockBlueprintView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);
  const lockPlanMutation = useLockPlanningSnapshotMutation();
  const basePath = `/events/${eventId}/planning`;
  const [approvalGesture, setApprovalGesture] = useState(false);
  const [budgetOverrideAcknowledged, setBudgetOverrideAcknowledged] = useState(false);

  const snapshot = snapshotQuery.data;
  const lockReadiness = snapshot?.lockReadiness;
  const isLocked = lockReadiness?.status === "LOCKED";
  const isOverBudget = snapshot?.budgetStatus?.overBudget === true;

  const otherRulesUnmet = useMemo(() => {
    if (!snapshot) return true;
    return snapshot.lockReadiness.reasons.some(
      (reason) =>
        reason.ruleType !== null
        && reason.ruleType !== "PLANNER_APPROVED"
        && reason.ruleType !== "BUDGET_WITHIN_PLAN",
    );
  }, [snapshot]);

  const budgetReason = snapshot?.lockReadiness.reasons.find(
    (r) => r.ruleType === "BUDGET_WITHIN_PLAN",
  );
  const budgetRulePassed = !budgetReason || (isOverBudget && budgetOverrideAcknowledged);

  const items = useMemo(
    () => buildCriteria(snapshot, approvalGesture),
    [snapshot, approvalGesture],
  );

  const canApprove = !otherRulesUnmet && !isLocked;
  const allPass = items.every((item) => item.passed) && budgetRulePassed;

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">
                Planning handoff
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-foreground">
                Lock plan
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Confirm that the plan is ready to move from planning into coordination.
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href={basePath}>
                <Icon name="ChevronLeft" size={16} />
                Back to overview
              </Link>
            </Button>
          </div>

          <PlanningStatusPanel
            basePath={basePath}
            isError={snapshotQuery.isError}
            isLoading={snapshotQuery.isLoading}
            isLocking={lockPlanMutation.isPending}
            onLockPlan={() =>
              lockPlanMutation.mutate({
                eventId,
                approval: true,
                acknowledgeBudgetOverride: budgetOverrideAcknowledged,
              })
            }
            snapshot={snapshot}
          />

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Handoff criteria
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  These checks are read from the Planning Snapshot and match the
                  lock action above.
                </p>
              </div>
              <Badge
                className="px-3 py-1"
                variant={allPass ? "success" : "warning"}
              >
                {allPass ? "Ready" : "Review"}
              </Badge>
            </div>

            <div className="mt-5 grid gap-3">
              {items.map((item) => (
                <div
                  className="grid gap-3 rounded-md border border-border bg-muted/20 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                  key={item.id}
                >
                  <div className="flex min-w-0 gap-3">
                    <Icon
                      className={item.passed ? "text-success" : "text-warning"}
                      name={item.passed ? "CheckCircle2" : "AlertTriangle"}
                      size={18}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {item.label}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <Badge variant={item.passed ? "success" : "outline"}>
                    {item.passed ? "Pass" : "Open"}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          {!isLocked ? (
            <>
              {isOverBudget ? (
                <Card className="p-5">
                  <div className="flex items-start gap-3 rounded-md border border-warning/30 bg-warning/10 p-4">
                    <Checkbox
                      checked={budgetOverrideAcknowledged}
                      disabled={lockPlanMutation.isPending}
                      id="budget-override-ack"
                      onCheckedChange={(v) => setBudgetOverrideAcknowledged(v === true)}
                    />
                    <Label className="cursor-pointer text-sm" htmlFor="budget-override-ack">
                      I acknowledge the service budgets exceed the planning budget
                    </Label>
                  </div>
                </Card>
              ) : null}
              <ApprovalGate
                approvalGesture={approvalGesture}
                canApprove={canApprove}
                disabled={!canApprove}
                isLocking={lockPlanMutation.isPending}
                onApprovalChange={setApprovalGesture}
                onLockPlan={() =>
                  lockPlanMutation.mutate({
                    eventId,
                    approval: true,
                    acknowledgeBudgetOverride: budgetOverrideAcknowledged,
                  })
                }
              />
            </>
          ) : null}
        </div>
      )}
    </EventWorkspaceShell>
  );
}
