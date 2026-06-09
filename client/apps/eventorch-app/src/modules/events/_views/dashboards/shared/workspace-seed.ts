import type {
  PlanningDashboardSnapshot,
  PlanningServiceNode,
} from "../../../types/corporate-planning";

// Maps backend CorporateEventSubtype values to the venue RFP event type labels.
const SUBTYPE_TO_VENUE_EVENT_TYPE: Record<string, string> = {
  CORPORATE_CONFERENCE: "Corporate Conference",
  LEADERSHIP_SUMMIT: "Corporate Conference",
  PRODUCT_LAUNCH: "Product Launch",
  AWARDS_GALA: "Awards Ceremony",
  ANNUAL_GENERAL_MEETING: "Annual General Meeting (AGM)",
  BOARD_MEETING: "Board Meeting",
  EXECUTIVE_RETREAT: "Team Away Day",
  TRAINING_WORKSHOP: "Training & Development",
  SEMINAR: "Training & Development",
  NETWORKING_EVENT: "Other",
  INVESTOR_EVENT: "Corporate Conference",
  PRESS_BRIEFING: "Other",
  COMPANY_TOWN_HALL: "Corporate Conference",
  TEAM_OFFSITE: "Team Away Day",
  CORPORATE_DINNER: "Gala Dinner",
  RECRUITMENT_EVENT: "Other",
  TRADE_SHOW_EXPO: "Trade Exhibition",
  CLIENT_APPRECIATION_EVENT: "Gala Dinner",
  INTERNAL_STRATEGY_SESSION: "Board Meeting",
};

// Extracts a city-level location string from a full venue address or venue name.
function extractCity(
  venueAddress: string | null,
  venueName: string | null,
): string {
  if (venueAddress) {
    const parts = venueAddress
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    // Return last two parts (typically city, country) or the full string if short.
    return parts.length >= 2 ? parts.slice(-2).join(", ") : venueAddress.trim();
  }
  return venueName?.trim() ?? "";
}

// Builds deterministic seed data for the venue RFP tool from the planning snapshot.
function buildVenueRfpSeed(
  snapshot: PlanningDashboardSnapshot,
): Record<string, unknown> {
  const o = snapshot.overview;
  const subtypeKey = o.primarySubtype ?? "";
  const eventType = SUBTYPE_TO_VENUE_EVENT_TYPE[subtypeKey] ?? "Other";
  const budget = o.planningBudget ?? 0;

  return {
    eventType,
    estimatedAttendance: o.attendeeCount ?? 0,
    startDate: o.startDate ?? "",
    endDate: o.endDate ?? "",
    preferredLocation: extractCity(o.venueAddress, o.venueName),
    // Treat planning budget as the venue ceiling; floor at 60% to give a range.
    budgetMin: budget ? Math.round(budget * 0.6) : 0,
    budgetMax: budget,
  };
}

// Entry point: returns tool-specific seed data keyed by service category.
// Returns an empty object for categories with no registered seed builder.
export function buildWorkspaceSeed(
  service: PlanningServiceNode,
  snapshot: PlanningDashboardSnapshot,
): Record<string, unknown> {
  switch (service.category) {
    case "VENUE_AND_SPACE":
      return buildVenueRfpSeed(snapshot);
    default:
      return {};
  }
}
