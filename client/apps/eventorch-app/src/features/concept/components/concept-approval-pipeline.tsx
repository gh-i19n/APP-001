"use client";

import {
  useApprovals,
  useRetryConceptHandoverMutation,
} from "@/features/approvals/hooks/use-approvals";
import type { ApprovalStepState } from "@/features/concept/components/approval-pipeline-step";
import { InternalReviewStep } from "@/features/concept/components/internal-review-step";
import { useConceptReview } from "@/features/concept/hooks/use-concept-review";
import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { ClientApprovalGate } from "@/features/event-workspace/components/client-approval-gate";
import {
  useEventAuthorization,
  useEventTeamMembers,
  useStageReadiness,
} from "@/features/event-workspace/hooks/use-planner-event";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { useEventClientContacts } from "@/features/event-workspace/services/event-client-contact.service";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type { ApprovalResponse } from "@eventorch/api/contracts/approval";
import { Icon } from "@eventorch/icons";
import { ActionBanner } from "@eventorch/ui/components/action-banner";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { BriefContradictionsIllustration } from "@eventorch/ui/illustrations/brief-contradictions-illustration";
import { BriefUnderstandingIllustration } from "@eventorch/ui/illustrations/brief-understanding-illustration";
import { BudgetBoundaryIllustration } from "@eventorch/ui/illustrations/budget-boundary-illustration";
import { ConceptDirectionIllustration } from "@eventorch/ui/illustrations/concept-direction-illustration";
import { DocumentHandoffIllustration } from "@eventorch/ui/illustrations/document-handoff-illustration";
import { InternalReviewIllustration } from "@eventorch/ui/illustrations/internal-review-illustration";
import { LaunchIllustration } from "@eventorch/ui/illustrations/launch-illustration";
import { PlanningChecklistIllustration } from "@eventorch/ui/illustrations/planning-checklist-illustration";

type NextDecisionIllustration =
  | "coordination"
  | "readiness"
  | "team-review"
  | "client-approval"
  | "brief-understanding"
  | "concept-direction"
  | "budget-boundary"
  | "brief-contradictions";

interface ConceptApprovalPipelineProps {
  readonly eventId: string;
}

interface NextDecision {
  readonly eyebrow: string;
  readonly title: string;
  readonly detail: string;
  readonly action: string;
  readonly href: string | null;
  readonly illustration: NextDecisionIllustration;
  readonly presentation?: "notice";
}

/** Corrects legacy readiness routes that point back to this gate. */
function readinessHref(
  eventId: string,
  check: { readonly code: string; readonly route?: string | null },
): string {
  if (check.code === "COMMERCIAL_GUARDRAIL_CONFIRMED") {
    return `/events/${eventId}/concept/commercial`;
  }
  return check.route ?? `/events/${eventId}/concept`;
}

/**
 * Turns live approval state into one unambiguous next decision. Keeping this
 * ordering in one function prevents the page hero, workflow steps, and
 * readiness summary from offering different next actions.
 */
function resolveNextDecision(input: {
  readonly eventId: string;
  readonly conceptLocked: boolean;
  readonly firstBlocker?: {
    readonly code: string;
    readonly label: string;
    readonly detail?: string | null;
    readonly route?: string | null;
  };
  readonly review: {
    readonly status: string;
    readonly current: boolean;
  } | null;
  readonly hasContacts: boolean;
  readonly clientStatus: string | null;
  readonly coordinationReady: boolean;
  readonly canManageReview: boolean;
  readonly hasEligibleReviewer: boolean;
}): NextDecision {
  if (input.conceptLocked) {
    if (!input.coordinationReady) {
      return {
        eyebrow: "Concept approved",
        title: "Coordination setup needs another attempt",
        detail:
          "The approved Concept is locked. Retry the handoff to finish setting up Coordination.",
        action: "Retry Coordination setup",
        href: null,
        illustration: "coordination",
      };
    }
    return {
      eyebrow: "Concept approved",
      title: "The planning baseline is ready for Coordination",
      detail:
        "The client-approved package is locked. Delivery planning can now work from one agreed direction.",
      action: "Open Coordination",
      href: `/events/${input.eventId}/coordination/master-plan`,
      illustration: "coordination",
    };
  }
  if (input.firstBlocker) {
    return {
      eyebrow: "Complete the approval package",
      title: input.firstBlocker.label,
      detail:
        input.firstBlocker.detail ||
        "Resolve this required Concept decision before team review can begin.",
      action: "Resolve this next",
      href: readinessHref(input.eventId, input.firstBlocker),
      illustration: readinessIllustrationFor(input.firstBlocker.code),
    };
  }
  if (!input.review || !input.review.current) {
    if (!input.canManageReview) {
      return {
        eyebrow: "Team review",
        title: "Ask a planner to assign a reviewer",
        detail:
          "An event planner with Concept editing access must choose a second reviewer.",
        action: "Reviewer assignment required",
        href: null,
        illustration: "team-review",
      };
    }
    if (!input.hasEligibleReviewer) {
      return {
        eyebrow: "Team review",
        title: "Add a teammate to review the Concept",
        detail: "The reviewer must be a different event teammate.",
        action: "Manage event team",
        href: `/events/${input.eventId}/people?tab=team`,
        illustration: "team-review",
      };
    }
    return {
      eyebrow: "Team review",
      title: "Choose a teammate to review the Concept",
      detail:
        "They review the version you assign. If the Concept changes later, it must be reviewed again.",
      action: "Assign reviewer",
      href: "#internal-review",
      illustration: "team-review",
    };
  }
  if (input.review.status === "PENDING") {
    return {
      eyebrow: "Team review",
      title: "Waiting for team review",
      detail:
        "A teammate must approve this Concept before you can send it to the client.",
      action: "View team review",
      href: "#internal-review",
      illustration: "team-review",
      presentation: "notice",
    };
  }
  if (input.review.status === "CHANGES_REQUESTED") {
    return {
      eyebrow: "Internal changes requested",
      title: "Revise the Concept and request a fresh review",
      detail:
        "The reviewer feedback is preserved below. A changed package needs its own sign-off.",
      action: "Review feedback",
      href: "#internal-review",
      illustration: "team-review",
    };
  }
  if (!input.hasContacts) {
    return {
      eyebrow: "Client sign-off",
      title: "Add the client decision-maker",
      detail:
        "The approval journey will let you add a contact and return with them selected.",
      action: "Choose client approvers",
      href: "#client-approval",
      illustration: "client-approval",
    };
  }
  if (input.clientStatus === "SENT") {
    return {
      eyebrow: "Client sign-off",
      title: "The Concept is awaiting the client decision",
      detail:
        "Track each recipient below. Every named approver must accept the package before it settles.",
      action: "View client progress",
      href: "#client-approval",
      illustration: "client-approval",
      presentation: "notice",
    };
  }
  if (input.clientStatus === "DRAFT") {
    return {
      eyebrow: "Client sign-off",
      title: "An unfinished approval draft needs attention",
      detail:
        "Review the client-approval step and discard the unsent draft before preparing a new request.",
      action: "Review unfinished draft",
      href: "#client-approval",
      illustration: "client-approval",
    };
  }
  if (["CHANGES_REQUESTED", "REJECTED"].includes(input.clientStatus ?? "")) {
    return {
      eyebrow: "Client response received",
      title: "Review the client feedback before resubmitting",
      detail:
        "The previous decision remains in the audit trail. Amend the package and send a fresh request when ready.",
      action: "Review client decision",
      href: "#client-approval",
      illustration: "client-approval",
    };
  }
  return {
    eyebrow: "Client sign-off",
    title: "Send the Concept for client approval",
    detail:
      "Choose every required decision-maker, preview exactly what they will see, and confirm the request.",
    action: "Choose client approvers",
    href: "#client-approval",
    illustration: "client-approval",
  };
}

function readinessIllustrationFor(code: string): NextDecisionIllustration {
  switch (code) {
    case "BRIEF_UNDERSTANDING_CONFIRMED":
      return "brief-understanding";
    case "EVENT_VISION_APPROVED":
      return "concept-direction";
    case "COMMERCIAL_GUARDRAIL_CONFIRMED":
      return "budget-boundary";
    case "OPEN_QUESTIONS_RESOLVED":
      return "brief-contradictions";
    default:
      return "readiness";
  }
}

function illustrationForNextDecision(illustration: NextDecisionIllustration) {
  switch (illustration) {
    case "coordination":
      return <LaunchIllustration />;
    case "readiness":
      return <PlanningChecklistIllustration />;
    case "team-review":
      return <InternalReviewIllustration />;
    case "client-approval":
      return <DocumentHandoffIllustration />;
    case "brief-understanding":
      return <BriefUnderstandingIllustration />;
    case "concept-direction":
      return <ConceptDirectionIllustration />;
    case "budget-boundary":
      return <BudgetBoundaryIllustration />;
    case "brief-contradictions":
      return <BriefContradictionsIllustration />;
  }
}

/**
 * Orchestrates the complete Concept gate as one approval dossier: preparation
 * readiness, internal sign-off, client sign-off, and the resulting locked
 * handover. It intentionally removes the generic stage checklist that used to
 * duplicate the same decisions below the workflow.
 */
export function ConceptApprovalPipeline({
  eventId,
}: ConceptApprovalPipelineProps) {
  const commercial = useCoordinationCommercialWorkspace(eventId);
  const reviewQuery = useConceptReview(eventId);
  const approvalsQuery = useApprovals(eventId);
  const contactsQuery = useEventClientContacts(eventId);
  const readinessQuery = useStageReadiness(eventId, "CONCEPT");
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const authorization = useEventAuthorization(eventId);
  const teamMembersQuery = useEventTeamMembers(eventId);
  const { data: session } = useSession();
  const retryHandover = useRetryConceptHandoverMutation(eventId);

  const allChecks = (readinessQuery.data?.groups ?? [])
    .flatMap((group) => group.checks)
    .filter((check) => check.code !== "EVENT_PLAN_APPROVED");
  const submissionBlockers = allChecks.filter(
    (check) => check.severity === "BLOCKER" && !check.complete,
  );
  const review = reviewQuery.data ?? null;
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;
  const coordinationReady =
    snapshotQuery.data?.overview.coordinationStageStatus !== undefined &&
    snapshotQuery.data.overview.coordinationStageStatus !== "NOT_STARTED";
  const canManageReview = canEventAction(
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
  const hasEligibleReviewer = (teamMembersQuery.data ?? []).some(
    (member) => member.userId && member.userId !== session?.user?.id,
  );
  const reviewApproved =
    conceptLocked || (review?.status === "APPROVED" && review.current);
  const latestApproval: ApprovalResponse | null =
    (approvalsQuery.data ?? []).find(
      (approval) => approval.subjectType === "EVENT_PLAN",
    ) ?? null;
  const commercialConfirmed =
    commercial.data?.guardrail?.status === "CONFIRMED";
  const packageReady =
    readinessQuery.data != null &&
    submissionBlockers.length === 0 &&
    commercialConfirmed;
  const nextDecision = resolveNextDecision({
    eventId,
    conceptLocked,
    firstBlocker: submissionBlockers[0],
    review: review ? { status: review.status, current: review.current } : null,
    hasContacts: (contactsQuery.data ?? []).length > 0,
    clientStatus: latestApproval?.status ?? null,
    coordinationReady,
    canManageReview,
    hasEligibleReviewer,
  });
  const canOpenReviewerPicker =
    packageReady &&
    canManageReview &&
    hasEligibleReviewer &&
    (!review ||
      !review.current ||
      ["CHANGES_REQUESTED", "WITHDRAWN", "SUPERSEDED"].includes(review.status));
  const canPrepareClientApproval =
    !conceptLocked &&
    canManageReview &&
    packageReady &&
    reviewApproved &&
    (!latestApproval ||
      ["WITHDRAWN", "REJECTED", "CHANGES_REQUESTED", "EXPIRED"].includes(
        latestApproval.status,
      ) ||
      latestApproval.status === "APPROVED");
  const reviewState: ApprovalStepState = reviewApproved
    ? "done"
    : packageReady
      ? "active"
      : "todo";
  const clientState: ApprovalStepState = conceptLocked
    ? "done"
    : reviewApproved && packageReady
      ? "active"
      : "todo";
  const isLoading =
    commercial.isLoading ||
    reviewQuery.isLoading ||
    approvalsQuery.isLoading ||
    contactsQuery.isLoading ||
    readinessQuery.isLoading ||
    snapshotQuery.isLoading ||
    authorization.isLoading ||
    teamMembersQuery.isLoading;
  const hasError =
    commercial.isError ||
    reviewQuery.isError ||
    approvalsQuery.isError ||
    contactsQuery.isError ||
    readinessQuery.isError ||
    snapshotQuery.isError ||
    authorization.isError ||
    teamMembersQuery.isError;

  if (isLoading) {
    return (
      <div className={cn("space-y-8")}>
        <LoadingSkeleton className={cn("h-56 w-full rounded-xl")} />
        <div className={cn("grid gap-8 lg:grid-cols-3")}>
          <LoadingSkeleton className={cn("h-96 rounded-xl lg:col-span-2")} />
          <LoadingSkeleton className={cn("h-80 rounded-xl")} />
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <div>
        <InlineNotice
          className={cn("mt-8")}
          title="Concept approval could not be loaded"
          tone="danger"
        >
          No approval action is available while part of the dossier is missing.
        </InlineNotice>
        <ActionButton
          className={cn("mt-3")}
          onClick={() => {
            void Promise.all([
              commercial.refetch(),
              reviewQuery.refetch(),
              approvalsQuery.refetch(),
              contactsQuery.refetch(),
              readinessQuery.refetch(),
              snapshotQuery.refetch(),
              authorization.refetch(),
              teamMembersQuery.refetch(),
            ]);
          }}
          type="button"
          variant="outline"
        >
          Try again
        </ActionButton>
      </div>
    );
  }

  /** Moves to the internal checkpoint and opens its reviewer picker directly. */
  function openReviewerPicker() {
    const section = document.getElementById("internal-review");
    const trigger = document.getElementById("internal-review-reviewer-trigger");
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    section?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "center",
    });
    window.requestAnimationFrame(() => {
      trigger?.focus();
      trigger?.click();
    });
  }

  /** Opens recipient selection directly from the primary next-step action. */
  function openClientApprovalRequest() {
    const trigger = document.getElementById("client-approval-request-trigger");
    if (trigger instanceof HTMLButtonElement) {
      trigger.click();
      return;
    }
    document.getElementById("client-approval")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "center",
    });
  }

  function retryCoordinationHandover() {
    retryHandover.mutate(undefined, {
      onSuccess: () => feedback.success("Coordination setup completed"),
      onError: (error) =>
        feedback.error(error, "Coordination setup could not be completed."),
    });
  }

  return (
    <>
      {nextDecision.presentation === "notice" ? (
        <InlineNotice role="status" title={nextDecision.title} tone="info">
          {nextDecision.detail}
        </InlineNotice>
      ) : (
        <section aria-labelledby="concept-approval-next-decision">
          <ActionBanner
            eyebrow={nextDecision.eyebrow}
            title={nextDecision.title}
            titleId="concept-approval-next-decision"
            description={nextDecision.detail}
            illustration={illustrationForNextDecision(
              nextDecision.illustration,
            )}
            actions={
              <ActionButton
                aria-haspopup={canPrepareClientApproval ? "dialog" : undefined}
                aria-controls={
                  canOpenReviewerPicker
                    ? "internal-review-reviewer-trigger"
                    : undefined
                }
                href={
                  canOpenReviewerPicker ||
                  canPrepareClientApproval ||
                  (conceptLocked && !coordinationReady)
                    ? undefined
                    : (nextDecision.href ?? undefined)
                }
                onClick={
                  canOpenReviewerPicker
                    ? openReviewerPicker
                    : canPrepareClientApproval
                      ? openClientApprovalRequest
                      : conceptLocked && !coordinationReady
                        ? retryCoordinationHandover
                        : undefined
                }
                isDisabled={
                  retryHandover.isPending ||
                  (nextDecision.href === null &&
                    !canOpenReviewerPicker &&
                    !(conceptLocked && !coordinationReady))
                }
                isLoading={retryHandover.isPending}
                size="sm"
                type="button"
              >
                {retryHandover.isPending
                  ? "Setting up Coordination…"
                  : nextDecision.action}
              </ActionButton>
            }
          />
        </section>
      )}

      <div className={cn("mt-10 grid items-start gap-8 lg:grid-cols-3")}>
        <section
          aria-labelledby="approval-flow-heading"
          className={cn("space-y-5 lg:col-span-2")}
        >
          <div>
            <h2
              className={cn("m-0 mt-2 text-xl font-semibold text-foreground")}
              id="approval-flow-heading"
            >
              {latestApproval?.status === "SENT"
                ? "Approval progress"
                : "Approve the Concept in two steps"}
            </h2>
          </div>
          <InternalReviewStep
            conceptLocked={conceptLocked}
            eventId={eventId}
            packageReady={packageReady}
            state={reviewState}
            stepNumber={1}
          />
          <ClientApprovalGate
            canManageApproval={canManageReview}
            conceptLocked={conceptLocked}
            contacts={contactsQuery.data ?? []}
            eventId={eventId}
            latestApproval={latestApproval ?? null}
            packageReady={packageReady}
            reviewApproved={reviewApproved}
            state={clientState}
            stepNumber={2}
          />
        </section>

        <aside
          aria-labelledby="approval-package-heading"
          className={cn(
            "rounded-xl bg-surface p-5 border border-border sm:p-6",
          )}
        >
          <div className={cn("flex items-start gap-3")}>
            <Icon
              className={cn("mt-0.5 text-primary")}
              name="TaskSquare"
              size={18}
            />
            <div>
              <h2
                className={cn("m-0 text-sm font-semibold text-foreground")}
                id="approval-package-heading"
              >
                Readiness before client approval
              </h2>
              <p
                className={cn(
                  "m-0 mt-1 text-xs leading-relaxed text-foreground-muted",
                )}
              >
                These checks form the frozen Concept package.
              </p>
            </div>
          </div>

          <div className={cn("mt-5 space-y-1")}>
            {allChecks.map((check) => (
              <div
                className={cn(
                  "flex items-start gap-3 p-3 bg-surface-subtle/50 rounded-lg",
                )}
                key={check.code}
              >
                <Icon
                  className={cn(
                    "shrink-0",
                    check.complete ? "text-success" : "text-foreground-muted",
                  )}
                  name={check.complete ? "TickCircle" : "RecordCircle"}
                  size={15}
                />
                <div className={cn("min-w-0 flex-1")}>
                  <p className={cn("m-0 text-xs font-medium text-foreground")}>
                    {check.label}
                  </p>
                  {!check.complete && check.detail ? (
                    <p
                      className={cn(
                        "m-0 my-1 text-xs text-foreground-muted font-light",
                      )}
                    >
                      {check.detail}
                    </p>
                  ) : null}
                  {!check.complete ? (
                    <div className="flex justify-end">
                      <ActionButton
                        type="button"
                        className={cn("h-auto text-xs font-normal py-0")}
                        href={readinessHref(eventId, check)}
                        size="sm"
                        variant="link"
                      >
                        Resolve
                      </ActionButton>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {packageReady ? (
            <InlineNotice
              className={cn("mt-5")}
              title={
                conceptLocked
                  ? "Approved baseline locked"
                  : "Package ready for governance"
              }
              tone={conceptLocked ? "success" : "info"}
            >
              {conceptLocked
                ? "This is the Concept record Coordination can now plan against."
                : "The preparation record is complete. Continue through the two decision steps beside it."}
            </InlineNotice>
          ) : null}
        </aside>
      </div>
    </>
  );
}
