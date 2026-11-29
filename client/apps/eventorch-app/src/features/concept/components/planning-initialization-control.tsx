import type { CoordinationProposalState } from "@eventorch/api/contracts/corporate-planning";
import { ActionButton } from "@eventorch/ui/components/action-button";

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
  const derivedLabel =
    label ?? proposalActionLabel(proposalState, hasWorkspace);
  const unavailable =
    disabled ||
    initializing ||
    !conceptApproved ||
    proposalState === "COMMITTED";

  return (
    <ActionButton isDisabled={unavailable} onClick={onInitialize} type="button">
      {initializing
        ? "Updating..."
        : !conceptApproved
          ? "Waiting on the client's approval of the concept"
          : derivedLabel}
    </ActionButton>
  );
}

/**
 * Chooses the CTA copy from the backend proposal state instead of plan-row guesses.
 *
 * The copy names what the planner gets — workstreams — rather than the
 * propose/commit vocabulary the generation service uses internally. "Commit" is
 * a write step in the service, not an action a planner performs, and surfacing
 * it here made a routine up-to-date plan read like a locked one.
 */
function proposalActionLabel(
  proposalState: CoordinationProposalState | undefined,
  hasWorkspace: boolean,
): string {
  if (proposalState === "READY") return "Update workstreams from proposal";
  if (proposalState === "STALE") return "Update from approved Concept";
  if (proposalState === "BUDGET_CHANGED")
    return "Update workstreams from budget";
  if (proposalState === "COMMITTED") return "Workstreams up to date";
  if (proposalState === "NONE") return "Generate workstream and services";
  return hasWorkspace ? "Regenerate plan" : "Generate workstream and services";
}
