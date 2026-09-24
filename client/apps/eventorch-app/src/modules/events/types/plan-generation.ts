export type PlanGenerationPhase = "creating-event" | "analyzing" | "done";

export interface PlanGenerationPhaseMeta {
  readonly key: PlanGenerationPhase;
  readonly label: string;
  readonly detail: string;
}

export const planGenerationPhases: readonly PlanGenerationPhaseMeta[] = [
  {
    key: "creating-event",
    label: "Create event draft",
    detail: "Reserving a slot in your workspace.",
  },
  {
    key: "analyzing",
    label: "Upload and analyze brief",
    detail:
      "Saving the source and preparing a reviewable understanding. This may take a moment.",
  },
];

export function planGenerationCompletedSteps(
  phase: PlanGenerationPhase,
): number {
  if (phase === "done") return planGenerationPhases.length;
  const index = planGenerationPhases.findIndex((entry) => entry.key === phase);
  if (index < 0) return 0;
  return index;
}
