"use client";

import { feedback } from "@/infrastructure/services/feedback";
import type { DeliveryPackage } from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import { useState } from "react";

/**
 * The steps of the accept-package journey.
 *
 * Modelled as one explicit state rather than a set of booleans so the flow is
 * only ever in one valid place. Accepting a package is a *major request
 * lifecycle*: it closes out a body of external work and cannot be silently
 * undone, so it runs as a guided modal — confirm what is affected, then a
 * terminal success the planner dismisses — never a bare button.
 */
type Step =
  | "closed"
  /** Confirmation naming exactly which engagements and outputs are accepted. */
  | "confirm"
  /** Terminal success, acknowledged explicitly by the planner. */
  | "accepted";

interface AcceptPackageFlowProps {
  readonly deliveryPackage: DeliveryPackage;
  /**
   * Whether the trigger should be shown. Gated here rather than by the parent
   * conditionally *rendering* the whole flow, so the terminal success modal
   * survives the accept: the act of accepting flips readiness to false, which
   * would unmount a parent-gated flow before it could acknowledge success.
   */
  readonly ready: boolean;
  /**
   * Signs the package off (transitions it to ACCEPTED). Rejects on failure so
   * the flow can keep the planner on the confirm step to retry.
   */
  readonly onAccept: () => Promise<unknown>;
  /** Extra classes for the trigger, merged after its own via cn(). */
  readonly triggerClassName?: string;
}

/**
 * Guides a planner through accepting a whole delivery package once it is ready
 * — every engagement accepted and every deliverable accepted or waived.
 *
 * The backend never auto-advances the package (it only computes `readyToAccept`
 * and cascades the engagements); this human sign-off is deliberately the last
 * word. The trigger names the outcome, the confirm step names exactly what is
 * being closed out, and success is a modal the planner dismisses.
 */
export function AcceptPackageFlow({
  deliveryPackage,
  ready,
  onAccept,
  triggerClassName,
}: AcceptPackageFlowProps) {
  const [step, setStep] = useState<Step>("closed");
  const [accepting, setAccepting] = useState(false);

  const engagements = deliveryPackage.serviceEngagements.filter(
    (engagement) => engagement.lifecycleStatus !== "CANCELLED",
  );
  const deliverables = deliveryPackage.deliverables;

  /** Accepts, then hands the planner a terminal state they must acknowledge. */
  async function accept() {
    setAccepting(true);
    try {
      await onAccept();
      setStep("accepted");
    } catch (error) {
      // Stay on confirm so the planner can retry without reopening the journey.
      feedback.error(error, "Unable to accept this package. Please try again.");
    } finally {
      setAccepting(false);
    }
  }

  return (
    <>
      {/*
        The trigger only appears while the package is ready. The modals below
        stay mounted regardless, so the success modal is not torn down when the
        accept flips readiness to false.
      */}
      {ready ? (
        <ActionButton
          className={cn(triggerClassName)}
          variant="primary"
          type="button"
          onClick={() => setStep("confirm")}
        >
          <Icon className="mr-2" name="TickCircle" size={14} />
          Accept package &amp; its outcomes
        </ActionButton>
      ) : null}

      {/* Step: confirm — name exactly what is being closed out. */}
      <AppDialog
        className="sm:max-w-lg"
        description="Accepting closes out this package and everything delivered under it. This cannot be undone."
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => setStep("closed")}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              isDisabled={accepting}
              isLoading={accepting}
              onClick={accept}
            >
              {accepting ? "Accepting…" : "Accept package"}
            </ActionButton>
          </div>
        }
        open={step === "confirm"}
        title={`Accept ${deliveryPackage.name}`}
        onOpenChange={(open) => {
          if (!open) setStep("closed");
        }}
      >
        <div className={cn("space-y-3")}>
          <InlineNotice tone="info" title="This package is ready to accept">
            Every provider engagement is accepted and every deliverable is
            accepted or waived.
          </InlineNotice>

          {engagements.length > 0 ? (
            <div className={cn("space-y-1")}>
              <p className={cn("text-xs font-semibold text-foreground")}>
                Services being accepted
              </p>
              <ul className={cn("space-y-0.5")}>
                {engagements.map((engagement) => (
                  <li
                    className={cn("text-sm text-foreground-muted")}
                    key={engagement.id}
                  >
                    {engagement.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {deliverables.length > 0 ? (
            <div className={cn("space-y-1")}>
              <p className={cn("text-xs font-semibold text-foreground")}>
                Outputs being closed out
              </p>
              <ul className={cn("space-y-0.5")}>
                {deliverables.map((deliverable) => (
                  <li
                    className={cn("text-sm text-foreground-muted")}
                    key={deliverable.id}
                  >
                    {deliverable.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </AppDialog>

      {/* Step: accepted — terminal success the planner dismisses. */}
      <AppDialog
        className="sm:max-w-md"
        footer={
          <div className="flex justify-end">
            <ActionButton
              type="button"
              variant="primary"
              onClick={() => setStep("closed")}
            >
              Done
            </ActionButton>
          </div>
        }
        open={step === "accepted"}
        title="Package accepted"
        onOpenChange={(open) => {
          if (!open) setStep("closed");
        }}
      >
        <div className={cn("space-y-2")}>
          <p className={cn("text-sm text-foreground-muted")}>
            <span className={cn("font-medium text-foreground")}>
              {deliveryPackage.name}
            </span>{" "}
            is accepted. Its work is closed out and its engagements and outputs
            are locked as delivered.
          </p>
        </div>
      </AppDialog>
    </>
  );
}
