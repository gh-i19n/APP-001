export type PlanGenerationPhase = "creating-event" | "analyzing" | "done";

export interface PlanGenerationPhaseMeta {
  readonly key: PlanGenerationPhase;
  readonly label: string;
  readonly detail: string;
}

export const planGenerationPhases: readonly PlanGenerationPhaseMeta[] = [
  {
    key: "creating-event",
    label: "Creating draft event",
    detail: "Reserving a slot in your workspace.",
  },
  {
    key: "analyzing",
    label: "Preparing your brief understanding",
    detail: "Analyzing the brief and saving its reviewable understanding.",
  },
];

export function planGenerationProgress(phase: PlanGenerationPhase): number {
  if (phase === "done") return 100;
  const index = planGenerationPhases.findIndex((entry) => entry.key === phase);
  if (index < 0) return 0;
  return Math.round(((index + 1) / planGenerationPhases.length) * 100);
}
