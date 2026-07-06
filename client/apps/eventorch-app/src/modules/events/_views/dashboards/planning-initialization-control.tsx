import { Button } from "@eventorch/ui/components/button";

interface PlanningInitializationControlProperties {
  readonly understandingGenerated: boolean;
  readonly bigIdeaGenerated: boolean;
  readonly hasWorkspace: boolean;
  readonly initializing: boolean;
  readonly onInitialize: () => void;
  readonly disabled?: boolean;
  readonly alwaysAvailable?: boolean;
  readonly label?: string;
}

export function PlanningInitializationControl({
  understandingGenerated,
  bigIdeaGenerated,
  hasWorkspace,
  initializing,
  onInitialize,
  disabled = false,
  alwaysAvailable = false,
  label,
}: PlanningInitializationControlProperties) {
  const hidden =
    !alwaysAvailable &&
    (!understandingGenerated || !bigIdeaGenerated) &&
    !initializing;
  if (hidden) return null;
  return (
    <Button
      disabled={disabled || initializing}
      onClick={onInitialize}
      type="button"
    >
      {initializing
        ? "Initializing..."
        : (label ??
          (hasWorkspace
            ? "Regenerate plan"
            : "Generate workstream and services"))}
    </Button>
  );
}
