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
 * The rollup heading each capability reports under.
 *
 * Must match the backend's BudgetCategoryDefaults display names exactly — the
 * estimate→budget bridge writes these spellings and rollups group on the raw
 * string, so a single character of drift silently splits one heading into two.
 *
 * Note the casing differs from CAPABILITY_LABELS above ("Venue & Production" vs
 * "Venue & production"). That is not an oversight: these are the stored grouping
 * keys, those are display text. Deriving the category from the capability rather
 * than letting anyone type it is what keeps the two from forking.
 */
export const CATEGORY_BY_CAPABILITY: Record<EventCapability, string> = {
  EVENT_DEFINITION: "Event Definition",
  PROGRAMME_AND_EXPERIENCE: "Programme & Experience",
  VENUE_AND_PRODUCTION: "Venue & Production",
  GUEST_MANAGEMENT: "Guest Management",
  HOSPITALITY_AND_TRAVEL: "Hospitality & Travel",
  MARKETING_AND_COMMS: "Marketing & Comms",
  COMMERCIAL_AND_PROCUREMENT: "Commercial & Procurement",
  RISK_AND_COMPLIANCE: "Risk & Compliance",
  TEAM_AND_DELIVERY: "Team & Delivery",
};

/** The heading a line reports under, or the unplaced bucket when it has none. */
export function categoryForCapability(
  capability: EventCapability | null,
): string | null {
  return capability ? CATEGORY_BY_CAPABILITY[capability] : null;
}

export const UNCATEGORISED = "Uncategorised";

export function capabilityLabel(capability: EventCapability | null): string {
  return capability ? CAPABILITY_LABELS[capability] : "General";
}
