"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { Progress } from "@eventorch/ui/components/progress";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useApprovals } from "../../hooks/use-approvals";
import { useConceptReview } from "../../hooks/use-concept-review";
import {
  useCoordinationCommercialWorkspace,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import { useStageReadiness } from "../../hooks/use-planner-event";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import { ClientApprovalGate } from "../lifecycle/client-approval-gate";
import type { ApprovalStepState } from "./approval-pipeline-step";
import { InternalReviewStep } from "./internal-review-step";

interface ConceptApprovalPipelineProps {
  readonly eventId: string;
}

interface NextDecision {
  readonly eyebrow: string;
  readonly title: string;
  readonly detail: string;
  readonly action: string;
  readonly href: string;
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
}): NextDecision {
  if (input.conceptLocked) {
    return {
      eyebrow: "Concept approved",
      title: "The planning baseline is ready for Coordination",
      detail:
        "The client-approved package is locked. Delivery planning can now work from one agreed direction.",
      action: "Open Coordination",
      href: `/events/${input.eventId}/coordination`,
    };
  }
  if (input.firstBlocker) {
    return {
      eyebrow: "Complete the approval package",
      title: input.firstBlocker.label,
      detail:
        input.firstBlocker.detail ||
        "Resolve this required Concept decision before internal sign-off begins.",
      action: "Resolve this next",
      href: readinessHref(input.eventId, input.firstBlocker),
    };
  }
  if (!input.review || !input.review.current) {
    return {
      eyebrow: "Internal sign-off",
      title: "Assign a second planner to review the Concept",
      detail:
        "The reviewer receives a frozen package, so later edits cannot silently inherit an earlier decision.",
      action: "Assign reviewer",
      href: "#internal-review",
    };
  }
  if (input.review.status === "PENDING") {
    return {
      eyebrow: "Internal sign-off",
      title: "The Concept is with the assigned reviewer",
      detail:
        "The client request remains locked until the reviewer approves this exact package.",
      action: "View internal review",
      href: "#internal-review",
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
    };
  }
  if (!input.hasContacts) {
    return {
      eyebrow: "Client sign-off",
      title: "Add the client decision-maker",
      detail:
        "The approval journey will let you add a contact and return with them selected.",
      action: "Prepare client approval",
      href: "#client-approval",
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
    };
  }
  return {
    eyebrow: "Client sign-off",
    title: "Send the frozen Concept package for approval",
    detail:
      "Choose every required decision-maker, preview exactly what they will see, and confirm the request.",
    action: "Prepare client approval",
    href: "#client-approval",
  };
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

  const allChecks = (readinessQuery.data?.groups ?? [])
    .flatMap((group) => group.checks)
    .filter((check) => check.code !== "EVENT_PLAN_APPROVED");
  const submissionBlockers = allChecks.filter(
    (check) => check.severity === "BLOCKER" && !check.complete,
  );
  const review = reviewQuery.data ?? null;
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;
  const reviewApproved =
    conceptLocked || (review?.status === "APPROVED" && review.current);
  const latestApproval = (approvalsQuery.data ?? []).find(
    (approval) => approval.subjectType === "EVENT_PLAN",
  );
  const commercialConfirmed =
    commercial.data?.guardrail?.status === "CONFIRMED";
  const packageReady =
    readinessQuery.data != null &&
    submissionBlockers.length === 0 &&
    commercialConfirmed;
  const completedChecks = allChecks.filter((check) => check.complete).length;
  const packageProgress =
    allChecks.length > 0
      ? Math.round((completedChecks / allChecks.length) * 100)
      : 0;
  const nextDecision = resolveNextDecision({
    eventId,
    conceptLocked,
    firstBlocker: submissionBlockers[0],
    review: review ? { status: review.status, current: review.current } : null,
    hasContacts: (contactsQuery.data ?? []).length > 0,
    clientStatus: latestApproval?.status ?? null,
  });
  const canOpenReviewerPicker =
    packageReady &&
    (!review ||
      !review.current ||
      ["CHANGES_REQUESTED", "WITHDRAWN", "SUPERSEDED"].includes(review.status));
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
    snapshotQuery.isLoading;
  const hasError =
    commercial.isError ||
    reviewQuery.isError ||
    approvalsQuery.isError ||
    contactsQuery.isError ||
    readinessQuery.isError ||
    snapshotQuery.isError;

  if (isLoading) {
    return (
      <div className={cn("space-y-8")}>
        <Skeleton className={cn("h-56 w-full rounded-xl")} />
        <div className={cn("grid gap-8 lg:grid-cols-3")}>
          <Skeleton className={cn("h-96 rounded-xl lg:col-span-2")} />
          <Skeleton className={cn("h-80 rounded-xl")} />
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <InlineNotice
        className={cn("mt-8")}
        icon={<Icon name="Warning2" size={15} />}
        title="Concept approval could not be loaded"
        tone="risk"
      >
        Refresh this page before making a governance decision. No approval
        action is available while part of the dossier is missing.
      </InlineNotice>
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

  return (
    <>
      <section
        className={cn(
          "overflow-hidden rounded-xl bg-primary-subtle border border-border",
        )}
      >
        <div className={cn("grid lg:grid-cols-3")}>
          <div className={cn("p-6 sm:p-8 lg:col-span-2")}>
            {/* Hero eyebrow: capitalize, matching the Concept overview hero —
                all-caps is reserved for the page eyebrow above the h1. */}
            <p
              className={cn(
                "m-0 text-xs font-semibold capitalize tracking-widest text-primary",
              )}
            >
              {nextDecision.eyebrow}
            </p>
            <h2
              className={cn(
                "m-0 mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-foreground",
              )}
            >
              {nextDecision.title}
            </h2>
            <p
              className={cn(
                "m-0 mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted",
              )}
            >
              {nextDecision.detail}
            </p>
            <MainButton
              aria-controls={
                canOpenReviewerPicker
                  ? "internal-review-reviewer-trigger"
                  : undefined
              }
              className={cn("mt-6")}
              href={canOpenReviewerPicker ? undefined : nextDecision.href}
              onClick={canOpenReviewerPicker ? openReviewerPicker : undefined}
              size="sm"
              type="button"
            >
              {nextDecision.action}
            </MainButton>
          </div>
          <div
            className={cn(
              "m-3 mt-0 rounded-xl bg-surface/80 p-5 lg:ml-0 lg:mt-3",
            )}
          >
            <div className={cn("flex items-baseline justify-between gap-4")}>
              <p
                className={cn(
                  "m-0 text-sm font-semibold text-foreground-muted",
                )}
              >
                Approval package
              </p>
              <p className={cn("m-0 text-sm font-semibold text-foreground")}>
                <NumericText>{`${completedChecks}/${allChecks.length}`}</NumericText>
              </p>
            </div>
            <Progress
              aria-label={`${packageProgress}% of the approval package complete`}
              className={cn("mt-3 h-1.5 bg-surface-subtle")}
              indicatorClassName={cn("bg-primary")}
              value={packageProgress}
            />
            <p
              className={cn(
                "m-0 mt-5 text-sm leading-relaxed text-foreground-muted",
              )}
            >
              Preparation is checked once here. Internal and client decisions
              are tracked separately below, so approval status never appears
              twice.
            </p>
          </div>
        </div>
      </section>

      <div className={cn("mt-10 grid items-start gap-8 lg:grid-cols-3")}>
        <section
          aria-labelledby="approval-flow-heading"
          className={cn("space-y-5 lg:col-span-2")}
        >
          <div>
            {/* Secondary section eyebrow: capitalize + muted. */}
            <p
              className={cn(
                "m-0 text-xs font-semibold capitalize tracking-widest text-foreground-muted",
              )}
            >
              Decision path
            </p>
            <h2
              className={cn("m-0 mt-2 text-xl font-semibold text-foreground")}
              id="approval-flow-heading"
            >
              Approve the Concept in two steps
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
            eventId={eventId}
            reviewApproved={reviewApproved}
            state={clientState}
            stepNumber={2}
            subjectType="EVENT_PLAN"
          />
        </section>

        <aside
          aria-labelledby="approval-package-heading"
          className={cn("rounded-xl bg-surface p-5 border border-border sm:p-6")}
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
                What the client will approve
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

          <div className={cn("mt-5 divide-y divide-border")}>
            {allChecks.map((check) => (
              <div
                className={cn("flex items-start gap-3 py-3")}
                key={check.code}
              >
                <Icon
                  className={cn(
                    "mt-0.5 shrink-0",
                    check.complete ? "text-success" : "text-foreground-muted",
                  )}
                  name={check.complete ? "TickCircle" : "RecordCircle"}
                  size={15}
                />
                <div className={cn("min-w-0 flex-1")}>
                  <p className={cn("m-0 text-sm font-medium text-foreground")}>
                    {check.label}
                  </p>
                  {!check.complete && check.detail ? (
                    <p
                      className={cn(
                        "m-0 mt-1 text-xs leading-relaxed text-foreground-muted",
                      )}
                    >
                      {check.detail}
                    </p>
                  ) : null}
                  {!check.complete ? (
                    <MainButton
                      className={cn("mt-1 h-auto px-0 py-0")}
                      href={readinessHref(eventId, check)}
                      size="link"
                      variant="link"
                    >
                      Resolve
                    </MainButton>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {packageReady ? (
            <InlineNotice
              className={cn("mt-5")}
              icon={<Icon name="TickCircle" size={15} />}
              title={
                conceptLocked
                  ? "Approved baseline locked"
                  : "Package ready for governance"
              }
              tone="ok"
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
