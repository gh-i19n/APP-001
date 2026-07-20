import type { EventCapability } from "../../../types/corporate-planning";

/**
 * Capability display labels shared across the budget surfaces.
 */
export const CAPABILITY_LABELS: Record<EventCapability, string> = {
  EVENT_DEFINITION: "Event definition",
  PROGRAMME_AND_EXPERIENCE: "Programme & experience",
  VENUE_AND_PRODUCTION: "Venue & production",
  GUEST_MANAGEMENT: "Guest management",
  HOSPITALITY_AND_TRAVEL: "Hospitality & travel",
  MARKETING_AND_COMMS: "Marketing & comms",
  COMMERCIAL_AND_PROCUREMENT: "Commercial & procurement",
  RISK_AND_COMPLIANCE: "Risk & compliance",
  TEAM_AND_DELIVERY: "Team & delivery",
};

export const EVENT_CAPABILITIES = Object.keys(
  CAPABILITY_LABELS,
) as EventCapability[];

/**
 * Suggested budget categories. Must match the backend's
 * BudgetCategoryDefaults display names exactly — the estimate→budget bridge
 * writes these spellings, and category rollups group on the raw string.
 */
export const CATEGORY_SUGGESTIONS: readonly string[] = [
  "Event Definition",
  "Programme & Experience",
  "Venue & Production",
  "Guest Management",
  "Hospitality & Travel",
  "Marketing & Comms",
  "Commercial & Procurement",
  "Risk & Compliance",
  "Team & Delivery",
];

export const UNCATEGORISED = "Uncategorised";

export function capabilityLabel(capability: EventCapability | null): string {
  return capability ? CAPABILITY_LABELS[capability] : "General";
}
