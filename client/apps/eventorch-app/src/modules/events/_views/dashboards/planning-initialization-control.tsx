import { Button } from "@eventorch/ui/components/button";

interface PlanningInitializationControlProperties {
  readonly bigIdeaApproved: boolean;
  readonly hasWorkspace: boolean;
  readonly initializing: boolean;
  readonly onInitialize: () => void;
}

export function PlanningInitializationControl({
  bigIdeaApproved,
  hasWorkspace,
  initializing,
  onInitialize,
}: PlanningInitializationControlProperties) {
  return (
    <section className="flex flex-col gap-5 rounded-xl bg-inverse-surface p-5 text-inverse-ink sm:flex-row sm:items-center sm:justify-between sm:p-7">
      <div>
        <div className="text-xs font-medium uppercase tracking-widest text-inverse-muted">
          Next stage
        </div>
        <p className="m-0 mt-2 font-serif text-2xl italic leading-snug tracking-tight">
          {hasWorkspace
            ? "Refresh the executable planning workspace."
            : "Initialize the executable planning workspace."}
        </p>
        <p className="m-0 mt-2 text-xs text-inverse-muted">
          {bigIdeaApproved
            ? "The confirmed understanding and approved Big Idea are ready."
            : "Approve the Big Idea before creating workstreams and services."}
        </p>
      </div>
      <Button
        disabled={!bigIdeaApproved || initializing}
        onClick={onInitialize}
        type="button"
      >
        {initializing
          ? "Initializing..."
          : hasWorkspace
            ? "Regenerate plan"
            : "Start planning"}
      </Button>
    </section>
  );
}
