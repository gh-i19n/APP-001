"use client";

import { BriefPageBody } from "@/features/concept/components/brief-page-body";
import {
  BriefChapterProgress,
  BriefUnderstandingMeta,
  BriefUnderstandingReviewPanel,
  UNDERSTANDING_CHAPTER_COUNT,
} from "@/features/concept/components/brief-understanding-document";
import { PlanGenerationLoader } from "@/features/concept/components/plan-generation-loader";
import {
  BriefUnderstandingMenu,
  UnderstandingContent,
} from "@/features/concept/components/understanding-view";
import {
  useBriefAttempt,
  useBriefUnderstanding,
  useBriefVersions,
  useRetryBrief,
} from "@/features/concept/hooks/use-planning";
import { EventPromptInput } from "@/features/event-catalog/components/event-prompt-input";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { EventActionGuard } from "@/features/event-workspace/components/event-permission-guard";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";

import { feedback } from "@/infrastructure/services/feedback";
import type { BriefIdentityChoice } from "@eventorch/api/contracts/corporate-planning";
import type { PlanGenerationPhase } from "@eventorch/api/contracts/plan-generation";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { SuccessModal } from "@eventorch/ui/components/success-modal";
import { ApprovedDocumentIllustration } from "@eventorch/ui/illustrations/approved-document-illustration";
import { cn } from "@eventorch/ui/lib/utils";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  WorkspaceTabs,
  WorkspaceTabPanel,
  WorkspaceTabList,
  WorkspaceTab,
} from "@eventorch/ui/components/workspace-tabs";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * The canonical Brief workspace keeps the interpreted planning document in
 * focus and moves uploaded source history into a supporting evidence tab.
 * This preserves one page for intake, review, editing, and client confirmation
 * without forcing every layer of that workflow into one continuous scroll.
 */
export function BriefView() {
  const router = useRouter();
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(planId);
  const [briefDialogOpen, setBriefDialogOpen] = useState(false);
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false);
  const [generationPhase, setGenerationPhase] =
    useState<PlanGenerationPhase | null>(null);
  const attemptQuery = useBriefAttempt(eventId);
  const attempt = attemptQuery.data;
  const retryBrief = useRetryBrief(eventId);
  const queryClient = useQueryClient();
  const lastFinished = useRef<string | null>(null);
  const retryKey = useRef<string | null>(null);
  const [showProgress, setShowProgress] = useState(false);
  const isBriefProcessing =
    generationPhase !== null || Boolean(attempt?.active);
  const openBriefDialog = () => {
    setShowProgress(Boolean(attempt?.active));
    setGenerationPhase(attempt?.active ? "analyzing" : null);
    setBriefDialogOpen(true);
  };
  const retrySavedBrief = (
    documentId: string,
    identityChoice?: BriefIdentityChoice,
  ) => {
    const key = identityChoice
      ? crypto.randomUUID()
      : (retryKey.current ??= crypto.randomUUID());
    retryBrief.mutate(
      { documentId, key, identityChoice },
      {
        onSuccess: () => {
          retryKey.current = null;
          setGenerationPhase("analyzing");
          setShowProgress(true);
          setBriefDialogOpen(true);
        },
        onError: (error) =>
          feedback.error(error, "Could not restart brief analysis."),
      },
    );
  };
  useEffect(() => {
    if (!attempt || attempt.active || lastFinished.current === attempt.id)
      return;
    lastFinished.current = attempt.id;
    setGenerationPhase(null);
    if (attempt.status !== "READY_FOR_REVIEW") {
      setShowProgress(true);
      return;
    }
    void queryClient.invalidateQueries({
      queryKey: conceptQueryKeys.corporate.all,
    });
    void queryClient.invalidateQueries({
      queryKey: eventCatalogQueryKeys.events.all,
    });
    setShowProgress(false);
    setBriefDialogOpen(false);
    setActiveTab("understanding");
    if (attempt.eventSlug && attempt.eventSlug !== eventId)
      router.replace(`/events/${attempt.eventSlug}/concept/brief`);
  }, [attempt, eventId, queryClient, router]);
  useEffect(() => {
    if (attempt?.active) {
      setGenerationPhase("analyzing");
      setShowProgress(true);
    }
  }, [attempt?.active]);
  const [activeTab, setActiveTab] = useState("understanding");
  const wasReadyToShare = useRef<boolean | null>(null);
  const content = understandingQuery.data?.content;
  const hasUnderstanding = Boolean(
    content &&
    (content.eventIdentity?.eventName ||
      content.objectives?.primaryObjective ||
      content.budget?.total != null ||
      content.venueAndSpaces?.venueName ||
      content.eventIdentity?.dates?.length ||
      content.audience?.onsitePlanningCount != null ||
      content.contradictions?.length),
  );
  const briefVersionsQuery = useBriefVersions(eventId);
  const briefVersions = briefVersionsQuery.data ?? [];
  const confirmedChapterCount =
    understandingQuery.data?.confirmedChapters?.length ?? 0;
  const readyToShare = confirmedChapterCount >= UNDERSTANDING_CHAPTER_COUNT;
  const reviewAtTop =
    readyToShare || understandingQuery.data?.status !== "DRAFT";
  const approvedVersion =
    understandingQuery.data?.status === "CONFIRMED"
      ? understandingQuery.data.latestVersionNumber
      : null;
  const approvalStorageKey =
    eventId && approvedVersion !== null
      ? `eventorch:brief-approval-seen:${eventId}:${approvedVersion}`
      : null;

  useEffect(() => {
    if (!approvalStorageKey) {
      setApprovalDialogOpen(false);
      return;
    }
    try {
      if (window.localStorage.getItem(approvalStorageKey) === "true") return;
    } catch {
      // Keep the success feedback available when browser storage is disabled.
    }
    setApprovalDialogOpen(true);
  }, [approvalStorageKey]);

  const closeApprovalDialog = () => {
    if (approvalStorageKey) {
      try {
        window.localStorage.setItem(approvalStorageKey, "true");
      } catch {
        // The dialog still closes if browser storage is disabled.
      }
    }
    setApprovalDialogOpen(false);
  };

  const reviewPanel =
    hasUnderstanding && planId && understandingQuery.data ? (
      <EventActionGuard action="APPROVE_PLAN" eventId={eventId} fallback={null}>
        <div
          className={cn("mt-7 w-full scroll-mt-24")}
          id={readyToShare ? "brief-client-review" : undefined}
        >
          <BriefUnderstandingReviewPanel
            allChaptersConfirmed={readyToShare}
            awaitingClientReview={
              understandingQuery.data.status === "UNDER_REVIEW"
            }
            clientContacts={snapshotQuery.data?.overview.clientContacts ?? []}
            alreadyConfirmed={understandingQuery.data.status === "CONFIRMED"}
            eventId={eventId}
            latestVersionNumber={understandingQuery.data.latestVersionNumber}
            planId={planId}
          />
        </div>
      </EventActionGuard>
    ) : null;

  useEffect(() => {
    if (!understandingQuery.data) return;
    if (
      wasReadyToShare.current === false &&
      readyToShare &&
      activeTab === "understanding"
    ) {
      window.requestAnimationFrame(() => {
        document
          .getElementById("brief-client-review")
          ?.scrollIntoView({ block: "start" });
      });
    }
    wasReadyToShare.current = readyToShare;
  }, [activeTab, readyToShare, understandingQuery.data]);

  return (
    <DesignShell active="concept">
      <>
        {eventId && (
          <AppDialog
            className={cn("sm:max-w-4xl")}
            contentOnly={isBriefProcessing}
            description={
              isBriefProcessing
                ? "The event draft is ready. Eventorch is analyzing this brief."
                : "Add the brief the client sent you."
            }
            onOpenChange={setBriefDialogOpen}
            open={briefDialogOpen}
            title={
              isBriefProcessing ? "Brief upload progress" : "Upload event brief"
            }
          >
            <div hidden={isBriefProcessing || showProgress}>
              <p
                className={cn(
                  "mb-4 text-sm leading-relaxed text-foreground-muted",
                )}
              >
                Paste the client brief below. You can review the event details
                before sharing them with the client.
              </p>
              <EventPromptInput
                existingEventId={eventId}
                onCancel={() => setBriefDialogOpen(false)}
                onPhaseChange={(phase) => {
                  setGenerationPhase(phase);
                  if (phase === "analyzing") setShowProgress(true);
                }}
                onCreated={() => {
                  setBriefDialogOpen(false);
                  feedback.success(
                    "Brief analysis complete",
                    "The updated understanding is ready to review.",
                  );
                }}
              />
            </div>
            {generationPhase !== null ||
            (showProgress && (!attempt || attempt.active)) ? (
              <PlanGenerationLoader phase={generationPhase ?? "analyzing"} />
            ) : null}
            {generationPhase === null &&
            showProgress &&
            attempt &&
            !attempt.active &&
            attempt.status !== "READY_FOR_REVIEW" ? (
              <InlineNotice
                title={
                  attempt.errorCode === "BRIEF_IDENTITY_UNCLEAR"
                    ? "Is this an update or a replacement?"
                    : "Your source is saved; analysis needs attention"
                }
                tone="warning"
              >
                <p>{attempt.message}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {attempt.errorCode === "BRIEF_IDENTITY_UNCLEAR" ? (
                    <>
                      <ActionButton
                        type="button"
                        size="sm"
                        disabled={retryBrief.isPending}
                        onClick={() =>
                          retrySavedBrief(attempt.documentId, "SAME_BRIEF")
                        }
                      >
                        Update current brief
                      </ActionButton>
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={retryBrief.isPending}
                        onClick={() =>
                          retrySavedBrief(attempt.documentId, "REPLACEMENT")
                        }
                      >
                        Replace current brief
                      </ActionButton>
                    </>
                  ) : (
                    <>
                      {attempt.retryable && (
                        <ActionButton
                          type="button"
                          size="sm"
                          disabled={retryBrief.isPending}
                          onClick={() => retrySavedBrief(attempt.documentId)}
                        >
                          Retry saved source
                        </ActionButton>
                      )}
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowProgress(false)}
                      >
                        Choose a replacement brief
                      </ActionButton>
                    </>
                  )}
                </div>
              </InlineNotice>
            ) : null}
          </AppDialog>
        )}

        <SuccessModal
          illustration={<ApprovedDocumentIllustration />}
          description={`The client approved brief version ${approvedVersion ?? ""}. Continue to the Big Idea to develop the event concept.`}
          actions={
            <ActionButton
              className="min-h-11 sm:min-h-9"
              onClick={() => {
                closeApprovalDialog();
                if (eventId) router.push(`/events/${eventId}/concept/big-idea`);
              }}
              size="default"
              type="button"
              variant="primary"
            >
              Continue to Big Idea
              <Icon className="ml-2" name="ArrowRight" size={14} />
            </ActionButton>
          }
          onOpenChange={(open) => {
            if (open) setApprovalDialogOpen(true);
            else closeApprovalDialog();
          }}
          open={approvalDialogOpen}
          title="Brief approved"
        />

        <PageContainer>
          <PageHeader
            title="Event Brief"
            description="Review each chapter against the uploaded brief, then confirm it before sharing with the client."
            actions={
              <>
                {!snapshotQuery.data?.overview.conceptLocked ? (
                  <EventActionGuard action="EDIT_CONCEPT" eventId={eventId}>
                    <ActionButton
                      onClick={openBriefDialog}
                      type="button"
                      variant={hasUnderstanding ? "primaryOutline" : "primary"}
                      size="sm"
                      className={cn("h-9")}
                    >
                      <Icon
                        className={cn("mr-2 size-4")}
                        name="DocumentUpload"
                      />
                      {attempt?.active
                        ? "View brief progress"
                        : hasUnderstanding
                          ? "Add updated brief"
                          : "Upload brief"}
                    </ActionButton>
                  </EventActionGuard>
                ) : null}
                {hasUnderstanding && <BriefUnderstandingMenu planId={planId} />}
              </>
            }
          />

          {attemptQuery.isError ? (
            <InlineNotice
              className="mt-6"
              title="Could not check brief progress"
              tone="warning"
            >
              Processing may still be running.{" "}
              <ActionButton
                type="button"
                size="sm"
                variant="outline"
                onClick={() => attemptQuery.refetch()}
              >
                Check again
              </ActionButton>
            </InlineNotice>
          ) : attempt && attempt.status !== "READY_FOR_REVIEW" ? (
            <InlineNotice
              className="mt-6"
              title={
                attempt.active
                  ? "Your brief is being prepared"
                  : "Brief analysis needs attention"
              }
              tone={attempt.active ? "info" : "warning"}
            >
              <p>
                {attempt.active
                  ? "Your source is saved. You can leave this page and return to check progress."
                  : attempt.message}
              </p>
              <EventActionGuard action="EDIT_CONCEPT" eventId={eventId}>
                <ActionButton
                  type="button"
                  className="mt-3"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setShowProgress(true);
                    setBriefDialogOpen(true);
                  }}
                >
                  View progress and next steps
                </ActionButton>
              </EventActionGuard>
            </InlineNotice>
          ) : !hasUnderstanding &&
            briefVersions.length > 0 &&
            !understandingQuery.isLoading &&
            !understandingQuery.isError ? (
            <InlineNotice
              className="mt-6"
              title="This brief has no usable analysis"
              tone="warning"
            >
              <p>
                The original source is saved. Reprocess it to prepare the brief
                for review.
              </p>
              <EventActionGuard action="EDIT_CONCEPT" eventId={eventId}>
                <ActionButton
                  type="button"
                  className="mt-3"
                  size="sm"
                  disabled={retryBrief.isPending}
                  onClick={() => retrySavedBrief(briefVersions[0]!.id)}
                >
                  Reprocess saved source
                </ActionButton>
              </EventActionGuard>
            </InlineNotice>
          ) : null}

          {reviewAtTop ? reviewPanel : null}

          <WorkspaceTabs
            className={cn("mt-16 gap-0")}
            onValueChange={setActiveTab}
            value={activeTab}
          >
            <WorkspaceTabList>
              <WorkspaceTab value="understanding">Review brief</WorkspaceTab>
              <WorkspaceTab value="sources">
                Uploaded briefs
                {briefVersionsQuery.isLoading
                  ? ""
                  : ` (${briefVersions.length})`}
              </WorkspaceTab>
            </WorkspaceTabList>
            <WorkspaceTabPanel className={cn("mt-6")} value="understanding">
              {hasUnderstanding || briefVersions.length === 0 ? (
                <UnderstandingContent
                  embedded
                  onUploadBrief={openBriefDialog}
                  showReviewPanel={false}
                  metaContent={
                    understandingQuery.data ? (
                      <div
                        className={cn(
                          "flex flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1",
                        )}
                      >
                        <BriefUnderstandingMeta
                          compact
                          understanding={understandingQuery.data}
                        />
                        <div className={cn("[&>p]:ml-0 [&>p]:text-xs")}>
                          <BriefChapterProgress
                            understanding={understandingQuery.data}
                          />
                        </div>
                      </div>
                    ) : null
                  }
                />
              ) : null}
            </WorkspaceTabPanel>
            <WorkspaceTabPanel className={cn("mt-6")} value="sources">
              {briefVersionsQuery.isLoading ? (
                <LoadingSkeleton
                  className={cn("mt-8 h-48 w-full rounded-lg")}
                />
              ) : briefVersionsQuery.isError ? (
                <InlineNotice
                  className={cn("mt-8")}
                  title="Could not load source briefs"
                  tone="warning"
                >
                  <div className={cn("flex flex-wrap items-center gap-3")}>
                    <span>Try again to see the uploaded briefs.</span>
                    <ActionButton
                      onClick={() => briefVersionsQuery.refetch()}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Retry
                    </ActionButton>
                  </div>
                </InlineNotice>
              ) : (
                <BriefPageBody
                  eventId={eventId}
                  headerAction={
                    briefVersions[0] && !attempt?.active ? (
                      <EventActionGuard action="EDIT_CONCEPT" eventId={eventId}>
                        <ActionButton
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={retryBrief.isPending}
                          onClick={() => retrySavedBrief(briefVersions[0]!.id)}
                        >
                          <Icon className="mr-2" name="Refresh" size={14} />
                          Reprocess latest source
                        </ActionButton>
                      </EventActionGuard>
                    ) : null
                  }
                  versions={briefVersions}
                />
              )}
            </WorkspaceTabPanel>
          </WorkspaceTabs>
        </PageContainer>
      </>
    </DesignShell>
  );
}

import { conceptQueryKeys } from "@/features/concept/services/query-keys";
import { eventCatalogQueryKeys } from "@/features/event-catalog/services/query-keys";
