import { Button } from "@eventorch/ui/components/button";

interface PlanningInitializationControlProperties {
  readonly bigIdeaApproved: boolean;
  readonly hasWorkspace: boolean;
  readonly initializing: boolean;
  readonly onInitialize: () => void;
  readonly disabled?: boolean;
}

export function PlanningInitializationControl({
  bigIdeaApproved,
  hasWorkspace,
  initializing,
  onInitialize,
  disabled = false,
}: PlanningInitializationControlProperties) {
  const hidden = !bigIdeaApproved && !initializing;
  if (hidden) return null;
  return (
    <Button
      disabled={disabled || initializing}
      onClick={onInitialize}
      type="button"
    >
      {initializing
        ? "Initializing..."
        : hasWorkspace
          ? "Regenerate plan"
          : "Generate workstream and services"}
    </Button>
  );
}
