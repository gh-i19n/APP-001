"use client";

import {
  conflictCurrentValue,
  isDecisionCardConflict,
} from "@/features/concept/components/conflict-decision-cards";
import { ConvertOpenItemToRiskModal } from "@/features/concept/components/convert-open-item-to-risk-modal";
import { IssueBlastRadiusDialog } from "@/features/concept/components/issue-blast-radius-dialog";
import {
  ResolutionEngine,
  type OpenItem,
} from "@/features/concept/components/open-items-panel";
import {
  useApprovePlanningIssueMutation,
  useAssignPlanningIssueMutation,
  useBriefUnderstanding,
  useDismissPlanningIssueMutation,
  useEscalatePlanningIssueMutation,
  usePlanningIssues,
  useRejectPlanningIssueMutation,
  useReopenPlanningIssueMutation,
  useResolvePlanningIssueMutation,
  useSetPlanningIssueDueDateMutation,
} from "@/features/concept/hooks/use-planning";
import type { ResolvableOpenItem } from "@/features/concept/types/resolution-engine-types";
import { isBriefQuestion } from "@/features/concept/utilities/brief-questions";
import { buildPlanningIssueAnswer } from "@/features/concept/utilities/plan-dashboard-helpers";
import {
  useEventAuthorization,
  useOrganizationMembers,
} from "@/features/event-workspace/hooks/use-planner-event";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { useAddClientContactMutation } from "@/features/event-workspace/services/event-client-contact.service";
import {
  useConvertOpenItemToRiskMutation,
  useOpenItemRiskConversions,
} from "@/features/risk-management/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type { ClientContact } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import { useState } from "react";

interface ClarificationQuestionsPanelProps {
  readonly eventId: string;
  readonly appearance?: "cards" | "workspace";
  readonly planId?: string;
  readonly clientContacts?: readonly ClientContact[];
  readonly layout?: "list" | "grid";
  readonly resolvedOnly?: boolean;
  readonly showHeader?: boolean;
  readonly showFilters?: boolean;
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

/** Normalizes server severity values before they enter the resolution engine. */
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
export const isClarificationQuestion = isBriefQuestion;

/**
 * Adapts planning issues, permissions, Brief context, and mutations into the
 * reusable resolution engine that powers the complete clarification journey.
 */
export function ClarificationQuestionsPanel({
  eventId,
  appearance = "cards",
  planId,
  clientContacts,
  layout = "list",
  resolvedOnly = false,
  showHeader = true,
  showFilters = false,
  showSectionIntro = false,
  emptyMessage = "Resolved brief contradictions will appear here.",
  issueIds,
}: ClarificationQuestionsPanelProps) {
  const { data: session } = useSession();
  const authorization = useEventAuthorization(eventId);
  const currentUserId = session?.user?.employee?.id as string | undefined;
  const canManageQuestions = canEventAction(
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
  const canResolveAllQuestions = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "EDIT_CONCEPT",
  );
  const canResolveAssignedQuestions = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "COMMENT",
  );
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const effectivePlanId = planId ?? snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(effectivePlanId);
  const briefConfirmed =
    understandingQuery.data?.latestConfirmedVersionId != null;
  const issuesQuery = usePlanningIssues(eventId);
  const resolveIssue = useResolvePlanningIssueMutation(
    eventId,
    effectivePlanId,
  );
  const approveIssue = useApprovePlanningIssueMutation(
    eventId,
    effectivePlanId,
  );
  const rejectIssue = useRejectPlanningIssueMutation(eventId, effectivePlanId);
  const dismissIssue = useDismissPlanningIssueMutation(eventId);
  const reopenIssue = useReopenPlanningIssueMutation(eventId);
  const assignIssue = useAssignPlanningIssueMutation(eventId);
  const escalateIssue = useEscalatePlanningIssueMutation(eventId);
  const setDueDate = useSetPlanningIssueDueDateMutation(eventId);
  const addClientContact = useAddClientContactMutation(eventId);
  const convertToRisk = useConvertOpenItemToRiskMutation(
    effectivePlanId,
    eventId,
  );
  const conversionsQuery = useOpenItemRiskConversions(effectivePlanId);
  const membersQuery = useOrganizationMembers();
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
    .sort((a, b) => {
      const rank = (status: string) => {
        if (status === "ANSWERED") return canResolveAllQuestions ? 0 : 3;
        if (status === "OPEN" || status === "REOPENED") return 1;
        if (status === "ESCALATED") return 2;
        if (status === "RESOLVED") return 4;
        return 5;
      };
      const byState = rank(a.status) - rank(b.status);
      if (byState !== 0) return byState;
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      const severity = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
      const bySeverity =
        (severity[a.severity as keyof typeof severity] ?? 4) -
        (severity[b.severity as keyof typeof severity] ?? 4);
      return bySeverity || a.createdAt.localeCompare(b.createdAt);
    })
    .map((issue) => {
      const conversion = conversionsBySource.get(`PLANNING_ISSUE:${issue.id}`);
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
        comparisonUnavailable:
          understandingQuery.isError ||
          understandingQuery.isLoading ||
          !understandingQuery.data?.content,
        proposedValue: issue.proposedValue,
        fieldCurrentValue: conflictCurrentValue(
          understandingQuery.data?.content as unknown as
            | Record<string, unknown>
            | undefined,
          issue.fieldPath,
        ),
        gapType: issue.gapType,
        affectedObjectsJson: issue.affectedObjectsJson,
        convertedRiskId: isRisk ? (conversion?.riskItemId ?? null) : null,
        convertedRiskDescription: isRisk
          ? (conversion?.riskDescription ?? null)
          : null,
      };
    });

  const services = snapshotQuery.data?.serviceGraph.nodes ?? [];
  const conversionsAvailable = Boolean(effectivePlanId) && canManageQuestions;
  const workspaceReady = services.length > 0;
  const effectiveClientContacts =
    clientContacts ?? snapshotQuery.data?.overview.clientContacts ?? [];

  /*
   * The queue skeleton mirrors the grouped decision rows so data arrival does
   * not cause the page to jump between unrelated shapes.
   */
  if (issuesQuery.isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading brief contradictions"
        className={cn(
          "overflow-hidden rounded-xl bg-surface border border-border",
        )}
      >
        {[0, 1, 2].map((row) => (
          <div
            className={cn("border-b border-border p-5 last:border-b-0")}
            key={row}
          >
            <Skeleton className={cn("h-3 w-24")} />
            <Skeleton className={cn("mt-3 h-4 w-5/6")} />
            <Skeleton className={cn("mt-2 h-3 w-1/2")} />
          </div>
        ))}
      </div>
    );
  }

  /* A failed queue remains recoverable in place and never resembles emptiness. */
  if (issuesQuery.isError) {
    return (
      <EmptyState
        className="min-h-72 bg-surface border border-border"
        icon={<Icon name="Warning2" size={20} />}
        title="Brief contradictions are unavailable"
        description="The existing decision record is safe. Reconnect and try loading the queue again."
        actions={
          <ActionButton
            type="button"
            onClick={() => void issuesQuery.refetch()}
            size="sm"
            variant="primary"
          >
            Try again
          </ActionButton>
        }
      />
    );
  }

  return (
    <section className={cn("space-y-3")}>
      {showSectionIntro ? (
        <div>
          <h3 className={cn("m-0 text-2xl font-medium text-foreground")}>
            Brief contradictions
          </h3>
          <p
            className={cn(
              "m-0 mt-1 text-sm leading-relaxed text-foreground-muted",
            )}
          >
            Resolve these differences against the Brief before confirming the
            event understanding.
          </p>
        </div>
      ) : null}
      {snapshotQuery.isError ? (
        <InlineNotice
          icon={<Icon name="Warning2" size={14} />}
          title="Some Brief context could not be loaded"
          tone="danger"
        >
          The queue is still available, but comparison values and client
          contacts may be incomplete. Retry before resolving a conflict.
          <ActionButton
            type="button"
            className="ml-3"
            size="sm"
            variant="outline"
            onClick={() => void snapshotQuery.refetch()}
          >
            Retry Brief context
          </ActionButton>
        </InlineNotice>
      ) : null}
      <ResolutionEngine
        appearance={appearance}
        clientContacts={effectiveClientContacts}
        currency={snapshotQuery.data?.overview.planningCurrency}
        briefConfirmed={briefConfirmed}
        currentUserId={currentUserId}
        canManageQuestions={canManageQuestions}
        canApproveQuestions={canResolveAllQuestions}
        canResolveAssignedQuestions={
          canResolveAssignedQuestions && !canResolveAllQuestions
        }
        emptyMessage={emptyMessage}
        eventId={eventId}
        internalAssignees={membersQuery.data ?? []}
        items={items}
        layout={layout}
        showFilters={showFilters}
        showHeader={showHeader}
        saving={
          resolveIssue.isPending ||
          approveIssue.isPending ||
          rejectIssue.isPending ||
          dismissIssue.isPending ||
          reopenIssue.isPending ||
          assignIssue.isPending ||
          escalateIssue.isPending ||
          setDueDate.isPending ||
          convertToRisk.isPending
        }
        onAddService={() => undefined}
        addingClientContact={addClientContact.isPending}
        onAddClientContact={async (input) => {
          const contact = await addClientContact.mutateAsync(input);
          return {
            email: contact.email,
            name: contact.name,
            role: contact.role ?? "Client stakeholder",
          };
        }}
        onAssignIssue={(input) =>
          assignIssue.mutateAsync({
            issueId: input.issueId,
            assigneeId: input.assigneeId,
          })
        }
        onCheckBlastRadius={workspaceReady ? setBlastRadiusItem : undefined}
        onConvertToRisk={conversionsAvailable ? setRiskItem : undefined}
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
            applyToEventDetails: input.applyToEventDetails,
          })
        }
        onApproveAnswer={
          canResolveAllQuestions
            ? (input) => approveIssue.mutateAsync(input)
            : undefined
        }
        onRejectAnswer={
          canResolveAllQuestions
            ? (input) => rejectIssue.mutateAsync(input)
            : undefined
        }
        onDismissIssue={
          canResolveAllQuestions
            ? (input) => dismissIssue.mutateAsync(input)
            : undefined
        }
        onReopenIssue={
          canResolveAllQuestions
            ? (input) => reopenIssue.mutateAsync(input)
            : undefined
        }
        onSetDueDate={(input) => setDueDate.mutateAsync(input)}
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
