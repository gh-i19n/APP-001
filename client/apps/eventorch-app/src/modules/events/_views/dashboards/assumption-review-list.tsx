export interface AssumptionEntry {
  readonly assumption: string;
  readonly basis: string | null;
  readonly needsReview: boolean;
}
