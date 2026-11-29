const NON_DESCRIPTIVE_VALUES = new Set([
  "true",
  "false",
  "yes",
  "no",
  "unknown",
  "n/a",
]);

/** A yes/no value does not tell a planner which dietary needs to support. */
export function dietaryDetailsNeedClarification(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  return (
    typeof value !== "string" ||
    NON_DESCRIPTIVE_VALUES.has(value.trim().toLowerCase())
  );
}

export function dietaryAccommodationDisplay(value: unknown): string {
  if (dietaryDetailsNeedClarification(value)) {
    return "Details need clarification";
  }
  return typeof value === "string" && value.trim()
    ? value.trim()
    : "Not specified in the brief";
}
