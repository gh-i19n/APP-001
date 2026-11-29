import { ActionButton } from "@eventorch/ui/components/action-button";
import { StateNotice } from "@eventorch/ui/components/state-notice";
import Link from "next/link";
export default function NotFound() {
  return (
    <StateNotice
      kind="not-found"
      title="This page could not be found"
      actions={
        <ActionButton asChild>
          <Link href="/">Return to the start</Link>
        </ActionButton>
      }
    >
      Check the link or return to the start to continue.
    </StateNotice>
  );
}
