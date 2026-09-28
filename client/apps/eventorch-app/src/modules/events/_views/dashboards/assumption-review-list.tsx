export interface AssumptionEntry {
  readonly assumption: string;
  readonly basis: string | null;
  readonly needsReview: boolean;
  readonly fieldPath?: string | null;
  /** JSON-encoded scalar, supplied by the analyser and applied only after planner approval. */
  readonly proposedValue?: string | null;
}
