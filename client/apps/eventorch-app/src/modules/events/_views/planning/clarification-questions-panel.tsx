"use client";

import { feedback } from "@/lib/tools/feedback";
import { useSession } from "@/lib/session";
import { useState } from "react";
import type { ClientContact } from "../../types/corporate-planning";
import {
  useAssignPlanningIssueMutation,
  useApprovePlanningIssueMutation,
  useBriefUnderstanding,
  useConvertOpenItemToConstraintMutation,
  useConvertOpenItemToRiskMutation,
  useConvertOpenItemToServiceMutation,
  useEscalatePlanningIssueMutation,
  useOpenItemServiceConversions,
  usePlanningDashboardSnapshotByEvent,
  usePlanningIssues,
  useResolvePlanningIssueMutation,
  useRejectPlanningIssueMutation,
  useSetPlanningIssueDueDateMutation,
} from "../../hooks/use-corporate-plan";
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import { useEventAuthorization } from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";
import { buildPlanningIssueAnswer } from "../dashboards/plan-dashboard-helpers";
import { ConvertOpenItemToConstraintModal } from "./convert-open-item-to-constraint-modal";
import { ConvertOpenItemToRiskModal } from "./convert-open-item-to-risk-modal";
import { ConvertOpenItemToServiceModal } from "./convert-open-item-to-service-modal";
import { IssueBlastRadiusDialog } from "./issue-blast-radius-dialog";
import { ResolutionEngine, type OpenItem } from "./open-items-panel";
import {
  conflictCurrentValue,
  isDecisionCardConflict,
} from "../dashboards/conflict-decision-cards";
import type { ResolvableOpenItem } from "./resolution-engine-types";

interface ClarificationQuestionsPanelProps {
  readonly eventId: string;
  readonly planId?: string;
  readonly clientContacts?: readonly ClientContact[];
  readonly layout?: "list" | "grid";
  readonly resolvedOnly?: boolean;
  readonly showHeader?: boolean;
  readonly showSectionIntro?: boolean;
  readonly emptyMessage?: string;
  readonly issueIds?: readonly string[];
}

const ISSUE_SEVERITIES: ReadonlySet<OpenItem["severity"]> = new Set([
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);

function clarificationSeverity(severity: string): OpenItem["severity"] {
  const normalized = severity.toUpperCase() as OpenItem["severity"];
  return ISSUE_SEVERITIES.has(normalized) ? normalized : "MEDIUM";
}

/**
 * Identifies the planning issues that belong in the clarification workflow.
 *
 * System rules always need a planner response. AI-derived issues belong here
 * only when they represent conflicting information rather than another kind
 * of planning follow-up.
 */
export function isClarificationQuestion(issue: {
  readonly source: string;
  readonly resolutionItemType: string | null;
}) {
  if (issue.source === "SYSTEM_RULE") return true;
  return (
    issue.source === "AI_INFERRED" &&
    issue.resolutionItemType === "CONFLICTING_INFORMATION"
  );
}

export function ClarificationQuestionsPanel({
  eventId,
  planId,
  clientContacts = [],
  layout = "list",
  resolvedOnly = false,
  showHeader = true,
  showSectionIntro = false,
  emptyMessage = "Resolved clarification questions will appear here.",
  issueIds,
}: ClarificationQuestionsPanelProps) {
  const { data: session } = useSession();
  const authorization = useEventAuthorization(eventId);
  const currentUserId = session?.user?.employee?.id as string | undefined;
  const canManageQuestions = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "MANAGE_RISKS",
  );
  const canResolveAllQuestions = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "EDIT_CONCEPT",
  );
  const canResolveAssignedQuestions = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "COMMENT",
  );
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const effectivePlanId = planId ?? snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(effectivePlanId);
  const briefConfirmed =
    understandingQuery.data?.latestConfirmedVersionId != null;
  const briefEdited =
    briefConfirmed && understandingQuery.data?.status !== "CONFIRMED";
  const issuesQuery = usePlanningIssues(eventId);
  const resolveIssue = useResolvePlanningIssueMutation(
    eventId,
    effectivePlanId,
  );
  const approveIssue = useApprovePlanningIssueMutation(eventId, effectivePlanId);
  const rejectIssue = useRejectPlanningIssueMutation(eventId, effectivePlanId);
  const assignIssue = useAssignPlanningIssueMutation(eventId);
  const escalateIssue = useEscalatePlanningIssueMutation(eventId);
  const setDueDate = useSetPlanningIssueDueDateMutation(eventId);
  const convertToService = useConvertOpenItemToServiceMutation(
    effectivePlanId,
    eventId,
  );
  const convertToConstraint = useConvertOpenItemToConstraintMutation(
    effectivePlanId,
    eventId,
  );
  const convertToRisk = useConvertOpenItemToRiskMutation(
    effectivePlanId,
    eventId,
  );
  const conversionsQuery = useOpenItemServiceConversions(effectivePlanId);
  const membersQuery = useOrganizationMembers();
  const [serviceItem, setServiceItem] = useState<ResolvableOpenItem | null>(
    null,
  );
  const [constraintItem, setConstraintItem] =
    useState<ResolvableOpenItem | null>(null);
  const [riskItem, setRiskItem] = useState<ResolvableOpenItem | null>(null);
  const [blastRadiusItem, setBlastRadiusItem] =
    useState<ResolvableOpenItem | null>(null);

  const conversionsBySource = new Map(
    (conversionsQuery.data ?? []).map((conversion) => [
      `${conversion.sourceType}:${conversion.sourceId}`,
      conversion,
    ]),
  );
  const items: OpenItem[] = (issuesQuery.data ?? [])
    .filter(
      (issue) =>
        isClarificationQuestion(issue) &&
        (!issueIds || issueIds.includes(issue.id)) &&
        (!resolvedOnly || issue.status === "RESOLVED"),
    )
    .map((issue) => {
      const conversion = conversionsBySource.get(`PLANNING_ISSUE:${issue.id}`);
      const isConstraint = conversion?.targetType === "CONSTRAINT";
      const isRisk = conversion?.targetType === "RISK";
      return {
        kind: "issue" as const,
        id: issue.id,
        label: issue.question,
        reason: issue.reason,
        severity: clarificationSeverity(issue.severity),
        status: issue.status,
        source: issue.source,
        readinessWeight: issue.readinessWeight,
        answerJson: issue.answerJson,
        resolvedAt: issue.resolvedAt,
        answerSchemaJson: issue.answerSchemaJson,
        assignedTo: issue.assignedTo,
        dueDate: issue.dueDate,
        overdue: issue.overdue,
        resolutionMode: issue.resolutionMode,
        resolutionItemType: issue.resolutionItemType,
        fieldDecision: isDecisionCardConflict(issue),
        proposedValue: issue.proposedValue,
        fieldCurrentValue: conflictCurrentValue(
          snapshotQuery.data?.overview as unknown as
            | Record<string, unknown>
            | undefined,
          issue.fieldPath,
        ),
        gapType: issue.gapType,
        affectedObjectsJson: issue.affectedObjectsJson,
        convertedServiceRequirementId: conversion?.serviceRequirementId ?? null,
        convertedServiceName:
          isConstraint || isRisk ? null : (conversion?.serviceName ?? null),
        convertedTargetType: conversion?.targetType ?? null,
        convertedConstraintServiceName: isConstraint
          ? (conversion?.serviceName ?? null)
          : null,
        convertedRiskId: isRisk ? (conversion?.riskItemId ?? null) : null,
        convertedRiskDescription: isRisk
          ? (conversion?.riskDescription ?? null)
          : null,
      };
    });

  const services = snapshotQuery.data?.serviceGraph.nodes ?? [];
  const conversionsAvailable = Boolean(effectivePlanId) && canManageQuestions;
  const workspaceReady = services.length > 0;

  return (
    <section className="space-y-3">
      {showSectionIntro ? (
        <div>
          <h3 className="m-0 text-2xl font-medium text-ink">
            Clarification questions
          </h3>
          <p className="m-0 mt-1 text-sm leading-relaxed text-ink-4">
            Resolve these questions internally or escalate them to a client
            contact before confirming the brief understanding.
          </p>
        </div>
      ) : null}
      {issuesQuery.isLoading ? (
        <div className="rounded-lg border border-rule bg-eo-card p-4 text-xs text-ink-4">
          Loading clarification questions...
        </div>
      ) : (
        <ResolutionEngine
          clientContacts={clientContacts}
          currency={snapshotQuery.data?.overview.planningCurrency}
          briefConfirmed={briefConfirmed}
          briefEdited={briefEdited}
          currentUserId={currentUserId}
          canManageQuestions={canManageQuestions}
          canResolveAssignedQuestions={canResolveAssignedQuestions && !canResolveAllQuestions}
          emptyMessage={emptyMessage}
          internalAssignees={membersQuery.data ?? []}
          items={items}
          layout={layout}
          showFilters={false}
          showHeader={showHeader}
          saving={
            resolveIssue.isPending ||
            approveIssue.isPending ||
            rejectIssue.isPending ||
            assignIssue.isPending ||
            escalateIssue.isPending ||
            setDueDate.isPending ||
            convertToService.isPending ||
            convertToConstraint.isPending ||
            convertToRisk.isPending
          }
          onAddService={() => undefined}
          onAssignIssue={(input) =>
            assignIssue.mutateAsync({
              issueId: input.issueId,
              assigneeId: input.assigneeId,
            })
          }
          onCheckBlastRadius={workspaceReady ? setBlastRadiusItem : undefined}
          onConvertToConstraint={
            conversionsAvailable ? setConstraintItem : undefined
          }
          onConvertToRisk={conversionsAvailable ? setRiskItem : undefined}
          onConvertToService={conversionsAvailable ? setServiceItem : undefined}
          onEscalateIssue={(input) =>
            escalateIssue.mutateAsync({
              issueId: input.issueId,
              clientEmail: input.clientEmail,
              clientName: input.clientName,
            })
          }
          onResolveIssue={(input) =>
            resolveIssue.mutateAsync({
              issueId: input.issueId,
              answer: buildPlanningIssueAnswer(input.answer),
            })
          }
          onApproveAnswer={canManageQuestions ? (input) => approveIssue.mutateAsync(input) : undefined}
          onRejectAnswer={canManageQuestions ? (input) => rejectIssue.mutateAsync(input) : undefined}
          onSetDueDate={(input) => setDueDate.mutateAsync(input)}
        />
      )}
      <ConvertOpenItemToServiceModal
        item={serviceItem}
        onOpenChange={(open) => {
          if (!open) {
            convertToService.reset();
            setServiceItem(null);
          }
        }}
        onSubmit={(input) =>
          convertToService.mutate(input, {
            onSuccess: () => {
              setServiceItem(null);
              feedback.success("Open item converted to a requirement");
            },
            onError: (error) =>
              feedback.error(
                error,
                "This requirement could not be added. Check the details and try again.",
              ),
          })
        }
        open={serviceItem !== null}
        saving={convertToService.isPending}
        services={services}
      />
      <ConvertOpenItemToConstraintModal
        item={constraintItem}
        onOpenChange={(open) => {
          if (!open) {
            convertToConstraint.reset();
            setConstraintItem(null);
          }
        }}
        onSubmit={(input) =>
          convertToConstraint.mutate(input, {
            onSuccess: () => {
              setConstraintItem(null);
              feedback.success("Open item converted to a constraint");
            },
            onError: (error) =>
              feedback.error(
                error,
                "This constraint could not be added. Check the details and try again.",
              ),
          })
        }
        open={constraintItem !== null}
        saving={convertToConstraint.isPending}
        services={services}
      />
      <ConvertOpenItemToRiskModal
        item={riskItem}
        onOpenChange={(open) => {
          if (!open) {
            convertToRisk.reset();
            setRiskItem(null);
          }
        }}
        onSubmit={(input) =>
          convertToRisk.mutate(input, {
            onSuccess: () => {
              setRiskItem(null);
              feedback.success("Open item converted to a risk");
            },
            onError: (error) =>
              feedback.error(
                error,
                "This risk could not be added. Check the details and try again.",
              ),
          })
        }
        open={riskItem !== null}
        saving={convertToRisk.isPending}
        services={services}
      />
      {blastRadiusItem && (
        <IssueBlastRadiusDialog
          open={blastRadiusItem !== null}
          onClose={() => setBlastRadiusItem(null)}
          eventId={eventId}
          issueId={blastRadiusItem.id}
          issueLabel={blastRadiusItem.label}
          onLogAsRisk={
            conversionsAvailable
              ? () => setRiskItem(blastRadiusItem)
              : undefined
          }
        />
      )}
    </section>
  );
}
