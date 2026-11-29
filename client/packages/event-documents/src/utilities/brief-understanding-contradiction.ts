import { formatNumber } from "@eventorch/ui/lib/utils";
import {
  formatDateRange,
  formatDateTime,
} from "@eventorch/ui/lib/utils/date-time";

const contradictionFieldLabels: Record<string, string> = {
  "eventIdentity.eventName": "Event name",
  "eventIdentity.hostOrganisation": "Host organisation",
  "eventIdentity.dates": "Event dates",
  "eventIdentity.duration": "Duration",
  "eventIdentity.eventType": "Event type",
  "objectives.primaryObjective": "Primary objective",
  "objectives.successCriteria": "Success criteria",
  "audience.onsitePlanningCount": "On-site attendees",
  "audience.audienceProfile": "Audience profile",
  "audience.demographics": "Audience demographics",
  "venueAndSpaces.venueName": "Venue name",
  "venueAndSpaces.venueAddress": "Venue address",
  "venueAndSpaces.capacity": "Venue capacity",
  "venueAndSpaces.city": "Venue city",
  "venueAndSpaces.country": "Venue country",
  "programme.format": "Programme format",
  "programme.duration": "Programme duration",
  "programme.agendaSummary": "Agenda",
  "budget.total": "Budget",
  "budget.currency": "Budget currency",
  "budget.notes": "Budget notes",
  "budget.categories": "Estimated spend",
  "catering.style": "Catering style",
  "accommodation.roomsRequired": "Rooms required",
  "accommodation.preferredHotel": "Preferred hotel",
  "registration.expectedRegistrations": "Expected registrations",
  "avProductionAndTechnology.requiresStreaming": "Streaming requirement",
  "avProductionAndTechnology.requiresStage": "Stage requirement",
  "sustainability.requiresCarbonReporting": "Carbon reporting",
  "complianceAndGovernance.requiresLicensing": "Licensing requirement",
};

export interface ContradictionEntry {
  readonly field1?: string;
  readonly value1?: unknown;
  readonly field2?: string;
  readonly value2?: unknown;
  readonly resolution?: string;
}

/** Marks brief-version drift (new brief vs. current UOB) — see BriefUnderstandingService. */
const BRIEF_DRIFT_PREFIX = "brief.";

/**
 * True for a contradiction backed by a real Brief contradictions item (a re-uploaded
 * brief disagreeing with the confirmed UOB). False for an intra-document
 * contradiction — the AI's own draft disagreeing with itself — which has no
 * Brief contradictions entry and is dismissed inline instead.
 */
export function isBriefDriftContradiction(entry: ContradictionEntry): boolean {
  return entry.field2?.startsWith(BRIEF_DRIFT_PREFIX) ?? false;
}

function contradictionLabel(fieldPath: string): string {
  return contradictionFieldLabels[fieldPath] ?? fieldPath;
}

function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

const ISO_DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NUMERIC_PATTERN = /^-?\d+(\.\d+)?$/;

function formatContradictionValue(value: unknown): string {
  if (typeof value === "number") return formatNumber(value);
  if (typeof value === "string") {
    if (ISO_DATETIME_PATTERN.test(value)) return formatDateTime(value);
    if (ISO_DATE_PATTERN.test(value)) return formatDateRange(value, value);
    if (NUMERIC_PATTERN.test(value)) {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) return formatNumber(numeric);
    }
  }
  return String(value);
}

export function contradictionSummary(item: ContradictionEntry): string {
  const resolution = item.resolution?.trim();
  if (resolution) return resolution;

  const firstValue = hasValue(item.value1)
    ? ` is listed as “${formatContradictionValue(item.value1)}”`
    : "";
  const secondField = item.field2
    ? `, but ${contradictionLabel(item.field2)}${
        hasValue(item.value2)
          ? ` is “${formatContradictionValue(item.value2)}”`
          : ""
      }`
    : "";

  return `${contradictionLabel(item.field1 ?? "")}${firstValue}${secondField}.`;
}
