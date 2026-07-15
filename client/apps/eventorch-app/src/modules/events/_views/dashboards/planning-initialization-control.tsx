import { Button } from "@eventorch/ui/components/button";

interface PlanningInitializationControlProperties {
  /** Whether the client has approved the event concept — the sole gate on workstream generation. */
  readonly conceptApproved: boolean;
  readonly hasWorkspace: boolean;
  readonly initializing: boolean;
  readonly onInitialize: () => void;
  readonly disabled?: boolean;
  readonly label?: string;
}

export function PlanningInitializationControl({
  conceptApproved,
  hasWorkspace,
  initializing,
  onInitialize,
  disabled = false,
  label,
}: PlanningInitializationControlProperties) {
  return (
    <Button
      disabled={disabled || initializing || !conceptApproved}
      onClick={onInitialize}
      type="button"
    >
      {initializing
        ? "Initializing..."
        : !conceptApproved
          ? "Waiting on the client's approval of the concept"
          : (label ??
            (hasWorkspace
              ? "Regenerate plan"
              : "Generate workstream and services"))}
    </Button>
  );
}
