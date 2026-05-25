export type PlanGenerationPhase =
  | "creating-event"
  | "saving-brief"
  | "extracting"
  | "classifying"
  | "normalizing"
  | "generating"
  | "finalizing"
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
    key: "saving-brief",
    label: "Saving your brief",
    detail: "Storing the source text for traceability.",
  },
  {
    key: "extracting",
    label: "Extracting key facts",
    detail: "Reading the brief and pulling out structured fields.",
  },
  {
    key: "classifying",
    label: "Classifying event type",
    detail: "Matching the brief to a corporate event category.",
  },
  {
    key: "normalizing",
    label: "Normalizing the schema",
    detail: "Resolving venue, audience, budget, and timing.",
  },
  {
    key: "generating",
    label: "Generating the plan",
    detail: "Assembling workstreams, services, dependencies, and risks.",
  },
  {
    key: "finalizing",
    label: "Finalizing your workspace",
    detail: "Wiring the plan into the planning dashboard.",
  },
];

export function planGenerationProgress(phase: PlanGenerationPhase): number {
  if (phase === "done") return 100;
  const index = planGenerationPhases.findIndex((entry) => entry.key === phase);
  if (index < 0) return 0;
  return Math.round(((index + 1) / planGenerationPhases.length) * 100);
}
