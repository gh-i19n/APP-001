import { Button } from "@eventorch/ui/components/button";
import type { CoordinationProposalState } from "../../types/corporate-planning";

interface PlanningInitializationControlProperties {
  /** Whether the client has approved the event concept — the sole gate on Coordination proposal generation. */
  readonly conceptApproved: boolean;
  readonly hasWorkspace: boolean;
  readonly initializing: boolean;
  readonly onInitialize: () => void;
  readonly disabled?: boolean;
  readonly label?: string;
  readonly proposalState?: CoordinationProposalState;
}

/** Renders the primary Concept-to-Coordination handoff action. */
export function PlanningInitializationControl({
  conceptApproved,
  hasWorkspace,
  initializing,
  onInitialize,
  disabled = false,
  label,
  proposalState,
}: PlanningInitializationControlProperties) {
  const derivedLabel = label ?? proposalActionLabel(proposalState, hasWorkspace);
  const unavailable =
    disabled ||
    initializing ||
    !conceptApproved ||
    proposalState === "COMMITTED";

  return (
    <Button disabled={unavailable} onClick={onInitialize} type="button">
      {initializing
        ? "Updating..."
        : !conceptApproved
          ? "Waiting on the client's approval of the concept"
          : derivedLabel}
    </Button>
  );
}

/** Chooses the CTA copy from the backend proposal state instead of plan-row guesses. */
function proposalActionLabel(
  proposalState: CoordinationProposalState | undefined,
  hasWorkspace: boolean,
): string {
  if (proposalState === "READY") return "Update workstreams from proposal";
  if (proposalState === "STALE") return "Update from approved Concept";
  if (proposalState === "COMMITTED") return "Coordination plan committed";
  if (proposalState === "NONE") return "Generate workstream and services";
  return hasWorkspace ? "Regenerate plan" : "Generate workstream and services";
}
