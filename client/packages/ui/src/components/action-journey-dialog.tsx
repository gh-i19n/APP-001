"use client";

import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { ActionButton } from "./action-button";
import { AppDialog } from "./app-dialog";
import { InlineNotice } from "./inline-notice";
import { SuccessFeedback } from "./success-feedback";

type JourneyStep = "REVIEW" | "SUBMITTING" | "FAILED" | "SUCCESS";
interface ActionJourneyDialogProps {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly successTitle: string;
  readonly successDescription: string;
  readonly children: ReactNode;
  readonly canConfirm?: boolean;
  readonly onConfirm: () => Promise<void>;
  readonly onClose: () => void;
  readonly continueLabel?: string;
  readonly onContinue?: () => void;
}
/** Review an obligation, retain input on failure, and acknowledge its confirmed result. */
export function ActionJourneyDialog({
  title,
  description,
  confirmLabel,
  successTitle,
  successDescription,
  children,
  canConfirm = true,
  onConfirm,
  onClose,
  continueLabel,
  onContinue,
}: ActionJourneyDialogProps) {
  const [restoreFocusTarget] = useState(() =>
    typeof document !== "undefined" &&
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const [step, setStep] = useState<JourneyStep>("REVIEW");
  const pending = step === "SUBMITTING";
  const success = step === "SUCCESS";
  return (
    <AppDialog
      className={cn("sm:max-w-xl")}
      description={success ? successDescription : description}
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
      onCloseAutoFocus={(event) => {
        if (restoreFocusTarget?.isConnected) {
          event.preventDefault();
          restoreFocusTarget.focus({ preventScroll: true });
        }
      }}
      open
      showSeparators={false}
      title={success ? successTitle : title}
      footer={
        <div className={cn("flex flex-wrap justify-end gap-3")}>
          <ActionButton
            isDisabled={pending}
            onClick={onClose}
            type="button"
            variant={success ? "outline" : "ghost"}
          >
            {success ? "Done" : "Cancel"}
          </ActionButton>
          {success ? (
            onContinue && continueLabel ? (
              <ActionButton
                onClick={() => {
                  onClose();
                  onContinue();
                }}
                type="button"
              >
                {continueLabel}
              </ActionButton>
            ) : null
          ) : (
            <ActionButton
              isDisabled={!canConfirm || pending}
              isLoading={pending}
              onClick={async () => {
                setStep("SUBMITTING");
                try {
                  await onConfirm();
                  setStep("SUCCESS");
                } catch {
                  setStep("FAILED");
                }
              }}
              type="button"
            >
              {pending ? "Saving…" : confirmLabel}
            </ActionButton>
          )}
        </div>
      }
    >
      {success ? (
        <SuccessFeedback
          className="gap-4 py-4"
          description={successDescription}
          illustrationClassName="size-24"
          title={successTitle}
        />
      ) : (
        <fieldset
          aria-busy={pending}
          aria-label={title}
          className={cn("flex min-w-0 flex-col gap-5")}
          disabled={pending}
        >
          {step === "FAILED" ? (
            <InlineNotice
              title="This action could not be completed"
              tone="danger"
            >
              Your entries are still here. Check the error details before trying
              again. If the outcome is uncertain, close this dialog and refresh
              the service first.
            </InlineNotice>
          ) : null}
          {children}
        </fieldset>
      )}
    </AppDialog>
  );
}
