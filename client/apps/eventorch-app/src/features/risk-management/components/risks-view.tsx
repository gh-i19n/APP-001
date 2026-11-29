"use client";

import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useEventAuthorization,
  useEventRiskActions,
  useEventRisks,
  useEventTeamMembers,
} from "@/features/event-workspace/hooks/use-planner-event";
import { RiskDialog } from "@/features/risk-management/components/risk-dialog";
import { RiskList } from "@/features/risk-management/components/risk-list";
import {
  RiskMatrix,
  type RiskMatrixPosition,
} from "@/features/risk-management/components/risk-matrix";
import { riskQueueHeadline } from "@/features/risk-management/utilities/risk-presentation";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type {
  EventRisk,
  EventRiskDraft,
  EventRiskStatus,
} from "@eventorch/api/contracts/event-risk";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { EmptyReviewQueueIllustration } from "@eventorch/ui/illustrations/empty-review-queue-illustration";
import { EmptyRiskRegisterIllustration } from "@eventorch/ui/illustrations/empty-risk-register-illustration";
import { cn } from "@eventorch/ui/lib/utils";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const openStatuses: EventRiskStatus[] = [
  "ACTIVE",
  "TREATING",
  "MONITORING",
  "ESCALATED",
  "REALIZED",
  "ACCEPTED",
];
function RiskRegister({ eventId }: { readonly eventId: string }) {
  const risksQuery = useEventRisks(eventId);
  const authorization = useEventAuthorization(eventId);
  const team = useEventTeamMembers(eventId);
  const workspace = useCoordinationCommercialWorkspace(eventId);
  const actions = useEventRiskActions(eventId);
  const scannedEvent = useRef<string | null>(null);
  const [selectedRisk, setSelectedRisk] = useState<EventRisk | "new" | null>(
    null,
  );
  const dialogTrigger = useRef<HTMLElement | null>(null);
  const dialogTriggerName = useRef<{
    readonly label: string | null;
    readonly text: string;
  } | null>(null);
  const [matrixPosition, setMatrixPosition] =
    useState<RiskMatrixPosition | null>(null);
  const auth = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const canManage = canEventAction(auth, "MANAGE_RISKS");
  const canAccept = canEventAction(auth, "APPROVE_PLAN");
  useEffect(() => {
    setMatrixPosition(null);
    setSelectedRisk(null);
  }, [eventId]);
  useEffect(() => {
    if (selectedRisk !== null) return;
    const trigger = dialogTrigger.current;
    const triggerName = dialogTriggerName.current;
    const replacement = trigger?.isConnected
      ? trigger
      : triggerName
        ? Array.from(document.querySelectorAll<HTMLElement>("button")).find(
            (item) =>
              triggerName.label
                ? item.getAttribute("aria-label") === triggerName.label
                : item.textContent?.trim() === triggerName.text,
          )
        : null;
    replacement?.focus({ preventScroll: true });
    dialogTrigger.current = null;
    dialogTriggerName.current = null;
  }, [selectedRisk]);
  useEffect(() => {
    if (!canManage || scannedEvent.current === eventId) return;
    scannedEvent.current = eventId;
    actions.analyze
      .mutateAsync(undefined)
      .catch(() =>
        toast.error("Automatic risk review failed. Retry from this page."),
      );
  }, [actions.analyze, canManage, eventId]);
  const risks = risksQuery.data ?? [];
  const candidates = risks.filter((risk) => risk.status === "CANDIDATE");
  const active = risks.filter((risk) => openStatuses.includes(risk.status));
  const historical = risks.filter(
    (risk) => risk.status === "CLOSED" || risk.status === "DISMISSED",
  );
  const matrixRisks = [...candidates, ...active];
  const matchesMatrixPosition = (risk: EventRisk) =>
    !matrixPosition ||
    (risk.impact === matrixPosition.impact &&
      risk.likelihood === matrixPosition.likelihood);
  const visibleCandidates = candidates.filter(matchesMatrixPosition);
  const visibleActive = active.filter(matchesMatrixPosition);
  const people = (team.data ?? []).filter((person) => person.userId);
  const packages = workspace.data?.packages ?? [];
  const packageLeadOwners = Object.fromEntries(
    packages.flatMap((deliveryPackage) => {
      const packageLead = deliveryPackage.packageTeam.find(
        (member) => member.role === "ACCOUNTABLE",
      );
      const leadUserId = team.data?.find(
        (member) => member.id === packageLead?.teamMemberId,
      )?.userId;
      return leadUserId ? [[deliveryPackage.id, leadUserId]] : [];
    }),
  );
  const personName = (id: string | null) =>
    people.find((person) => person.userId === id)?.name ?? "Unassigned";
  const packageName = (id: string | null) =>
    packages.find((item) => item.id === id)?.name ?? null;
  const explainEvidence = (evidence: string) => {
    let explanation = evidence;
    packages.forEach((item) => {
      explanation = explanation.replaceAll(item.id, item.name);
    });
    return explanation
      .replace(
        /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi,
        "a linked package",
      )
      .replace(/non-blocking dependency/gi, "suggested handoff")
      .replace(/active blocking link/gi, "required handoff")
      .replace(/predecessor/gi, "earlier work")
      .replace(/successor/gi, "dependent work")
      .replace(/\s+/g, " ")
      .trim();
  };

  const openRisk = (risk: EventRisk | "new", trigger: HTMLElement) => {
    dialogTrigger.current = trigger;
    dialogTriggerName.current = {
      label: trigger.getAttribute("aria-label"),
      text: trigger.textContent?.trim() ?? "",
    };
    setSelectedRisk(risk);
  };
  const closeRisk = () => {
    setSelectedRisk(null);
  };
  const save = async (
    risk: EventRisk | "new",
    draft: EventRiskDraft,
  ): Promise<EventRisk | null> => {
    if (!canManage) return null;
    try {
      const updated =
        risk === "new"
          ? await actions.create.mutateAsync(draft)
          : await actions.update.mutateAsync({ risk, draft });
      toast.success("Risk saved.");
      return updated;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save risk.",
      );
      return null;
    }
  };
  const decide = async (
    risk: EventRisk,
    status: EventRiskStatus,
    reason: string,
  ) => {
    try {
      await actions.decide.mutateAsync({ risk, status, reason });
      toast.success("Decision recorded.");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not record decision.",
      );
      return false;
    }
  };

  return (
    <PageContainer as="section" className={cn("pb-12 pt-6")}>
      <PageHeader
        title="Risk review"
        description="Review issues the software finds. Add relevant ones to the risk register and assign an owner."
      />
      {canManage ? (
        <div
          className={cn(
            "mt-5 flex flex-wrap items-center justify-between gap-3",
          )}
        >
          <div
            aria-label="Risk signal actions"
            className={cn("flex flex-wrap items-center gap-2")}
            role="group"
          >
            <ActionButton
              type="button"
              variant="outline"
              size="sm"
              disabled={actions.analyze.isPending}
              icon={<Icon name="RefreshCw" size={15} />}
              isLeftIconVisible
              onClick={() =>
                actions.analyze
                  .mutateAsync(undefined)
                  .then(() => toast.success("Signals refreshed."))
                  .catch(() => toast.error("Risk analysis failed."))
              }
            >
              {actions.analyze.isPending
                ? "Checking…"
                : "Check current signals"}
            </ActionButton>
            <ActionButton
              type="button"
              variant="outline"
              size="sm"
              disabled={
                actions.suggest.isPending || actions.headlines.isPending
              }
              icon={<Icon name="MagicStar" size={15} />}
              isLeftIconVisible
              onClick={async () => {
                try {
                  const result = await actions.suggestWithAi();
                  // A successful run can add nothing: the AI may raise no
                  // risks, or only risks already recorded or dismissed on
                  // this event, which the service skips. Say so, rather
                  // than announcing suggestions that do not exist.
                  if (result.candidateCount === 0) {
                    toast.info(
                      "No new risks to review. The AI checked your packages and dependency links and found nothing beyond what is already recorded or dismissed.",
                    );
                    return;
                  }
                  const suggestionSummary = `${result.candidateCount} risk ${result.candidateCount === 1 ? "suggestion is" : "suggestions are"} waiting for review.`;
                  const pending = result.risks.filter(
                    (risk) =>
                      riskQueueHeadline(risk) ===
                      "Summary pending — review the full risk",
                  ).length;
                  if (pending > 0) {
                    toast.warning(
                      `${pending} risk ${pending === 1 ? "headline still needs" : "headlines still need"} review.`,
                    );
                  } else if (!result.headlinesRefreshed) {
                    toast.warning(
                      `${suggestionSummary} Some risk headlines could not be prepared.`,
                    );
                  } else {
                    toast.success(suggestionSummary);
                  }
                } catch {
                  toast.error(
                    "AI suggestions are unavailable. Existing risks remain available.",
                  );
                  return;
                }
              }}
            >
              {actions.suggest.isPending || actions.headlines.isPending
                ? "Reviewing…"
                : "Suggest with AI"}
            </ActionButton>
          </div>
          <ActionButton
            type="button"
            size="sm"
            icon={<Icon name="Add" size={15} />}
            isLeftIconVisible
            onClick={(event) => openRisk("new", event.currentTarget)}
            aria-haspopup="dialog"
          >
            Record a risk
          </ActionButton>
        </div>
      ) : null}
      {risksQuery.isPending ? (
        <p className={cn("mt-6 text-sm text-foreground-muted")}>
          Loading risks…
        </p>
      ) : null}
      {risksQuery.isError ? (
        <InlineNotice
          className={cn("mt-6")}
          tone="danger"
          title="Risk register could not be loaded"
          actions={
            <ActionButton
              type="button"
              size="sm"
              variant="outline"
              onClick={() => risksQuery.refetch()}
            >
              Try again
            </ActionButton>
          }
        />
      ) : null}
      {!risksQuery.isPending && !risksQuery.isError ? (
        <div className={cn("mt-7 flex flex-col gap-8")}>
          <RiskMatrix
            risks={matrixRisks}
            selectedPosition={matrixPosition}
            onPositionSelect={setMatrixPosition}
          />
          <RiskList
            title={`Signals to review · ${visibleCandidates.length}${matrixPosition ? ` of ${candidates.length}` : ""}`}
            description="See why each issue was flagged, then add it to the register or dismiss it."
            risks={visibleCandidates}
            canManage={canManage}
            packageName={packageName}
            onReview={openRisk}
            emptyIllustration={<EmptyReviewQueueIllustration />}
          />
          <RiskList
            title={`In the risk register · ${visibleActive.length}${matrixPosition ? ` of ${active.length}` : ""}`}
            description="These risks are being managed across Planning, Coordination, and Control."
            risks={visibleActive}
            canManage={canManage}
            packageName={packageName}
            onReview={openRisk}
            emptyIllustration={<EmptyRiskRegisterIllustration />}
          />
          {historical.length ? (
            <details className={cn("pt-2")}>
              <summary className={cn("cursor-pointer text-sm font-semibold")}>
                Closed and dismissed · {historical.length}
              </summary>
              <div className={cn("mt-4")}>
                <RiskList
                  title="History"
                  risks={historical}
                  canManage={canManage}
                  packageName={packageName}
                  onReview={openRisk}
                />
              </div>
            </details>
          ) : null}
        </div>
      ) : null}
      {selectedRisk ? (
        <RiskDialog
          key={selectedRisk === "new" ? "new" : selectedRisk.id}
          risk={
            selectedRisk === "new"
              ? "new"
              : (risks.find((item) => item.id === selectedRisk.id) ??
                selectedRisk)
          }
          canManage={canManage}
          canAccept={canAccept}
          personName={personName}
          packageName={packageName}
          explainEvidence={explainEvidence}
          onClose={closeRisk}
          onSave={save}
          onDecide={decide}
          people={people.flatMap((person) =>
            person.userId ? [{ id: person.userId, name: person.name }] : [],
          )}
          packages={packages}
          packageLeadOwners={packageLeadOwners}
          packageLeadOwnersReady={workspace.isSuccess && team.isSuccess}
          teamLoading={team.isPending}
          teamError={team.isError}
          onRetryTeam={() => {
            void team.refetch();
          }}
        />
      ) : null}
    </PageContainer>
  );
}

export function RisksView({
  stage = "control",
}: {
  readonly stage?: "coordination" | "control";
}) {
  const params = useParams<{ eventId: string }>();
  return (
    <DesignShell active={stage}>
      <RiskRegister eventId={params.eventId} />
    </DesignShell>
  );
}
