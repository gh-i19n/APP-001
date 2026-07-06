export type PlanGenerationPhase =
  | "creating-event"
  | "analyzing"
  | "generating"
  | "done";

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
    label: "Analysing your brief",
    detail: "Classifying, extracting, and normalising the brief in one pass.",
  },
  {
    key: "generating",
    label: "Drafting the understanding of the brief",
    detail: "Organising the brief into a reviewable professional document.",
  },
];

export function planGenerationProgress(phase: PlanGenerationPhase): number {
  if (phase === "done") return 100;
  const index = planGenerationPhases.findIndex((entry) => entry.key === phase);
  if (index < 0) return 0;
  return Math.round(((index + 1) / planGenerationPhases.length) * 100);
}
