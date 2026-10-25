"use client";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { StateNotice } from "@eventorch/ui/components/state-notice";
export default function ApplicationError({
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <StateNotice
      kind="error"
      title="This page could not be loaded"
      actions={
        <ActionButton type="button" onClick={reset}>
          Try again
        </ActionButton>
      }
    >
      Your request could not be completed. Try loading this page again.
    </StateNotice>
  );
}
