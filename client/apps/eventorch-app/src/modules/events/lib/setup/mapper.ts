import { eventBlueprint } from "./data";
import type {
  EventApiDetail,
  EventApiListItem,
  EventBlueprint,
  EventBlueprintFallbackField,
  EventType,
} from "../../types/orchestration";

export interface PlannerEventSource {
  readonly listItem: EventApiListItem;
  readonly detail?: EventApiDetail;
}

const eventTypeLabels: Record<EventType, string> = {
  CONFERENCE: "Conference",
  CORPORATE_EVENT: "Corporate event",
  FESTIVAL: "Festival",
  INTERNAL_OPS: "Internal operations",
  OTHER: "Other event",
  PRODUCT_LAUNCH: "Product launch",
  TRAINING_BOOTCAMP: "Training bootcamp",
  WEDDING: "Wedding",
  WORKSHOP: "Workshop",
};

const formatDisplayDate = (date: string): string =>
  new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

const formatDateRange = (
  startDate: string | null,
  endDate: string | null,
): string | null => {
  if (!startDate && !endDate) return null;
  if (startDate && endDate && startDate !== endDate) {
    return `${formatDisplayDate(startDate)} - ${formatDisplayDate(endDate)}`;
  }

  return formatDisplayDate(startDate ?? endDate ?? "");
};

const isPresent = (value: string | null | undefined): value is string =>
  Boolean(value?.trim());

const extractExpectedAttendance = (
  description: string | null | undefined,
): number | null => {
  const match = description?.match(
    /(\d{1,6})\s*(attendees|guests|people|participants|delegates|pax)\b/i,
  );
  if (!match?.[1]) return null;

  const count = Number(match[1]);
  return Number.isFinite(count) && count > 0 ? count : null;
};

const extractPlanningBudget = (
  description: string | null | undefined,
): number | null => {
  const match = description?.match(
    /\b(?:budget|cost|spend)\s*(?:of|is|around|about|:)?\s*\$?\s*(\d{1,12}(?:,\d{3})*(?:\.\d{1,2})?|\d{1,12}(?:\.\d{1,2})?)\b/i,
  );
  if (!match?.[1]) return null;

  const budget = Number(match[1].replaceAll(",", ""));
  return Number.isFinite(budget) && budget >= 0 ? budget : null;
};

export function buildPlannerBlueprint(
  source?: PlannerEventSource,
): EventBlueprint {
  if (!source) {
    return {
      ...eventBlueprint,
      fallbackFields: [
        "id",
        "category",
        "dateRange",
        "venue",
        "organizer",
        "expectedAttendance",
        "budget",
        "plannedSpend",
        "targetServices",
        "services",
      ],
      services: eventBlueprint.services.map((service) => ({
        ...service,
        isFallback: true,
      })),
    };
  }

  const event = source.detail ?? source.listItem;
  const fallbackFields = new Set<EventBlueprintFallbackField>(["services"]);
  const dateRange = formatDateRange(event.startDate, event.endDate);
  const venue = source.detail?.venueName;
  const eventType = event.eventType;
  const totalServices = event.totalServices;
  const expectedAttendance =
    event.attendeeCount ??
    extractExpectedAttendance(source.detail?.description);
  const planningBudget =
    event.planningBudget ?? extractPlanningBudget(source.detail?.description);

  if (!eventType) fallbackFields.add("category");
  if (!dateRange) fallbackFields.add("dateRange");
  if (!isPresent(venue)) fallbackFields.add("venue");
  fallbackFields.add("organizer");
  if (expectedAttendance === null) fallbackFields.add("expectedAttendance");
  if (planningBudget === null) fallbackFields.add("budget");
  fallbackFields.add("plannedSpend");
  if (totalServices <= 0) fallbackFields.add("targetServices");

  return {
    ...eventBlueprint,
    id: event.id,
    name: isPresent(event.name) ? event.name : eventBlueprint.name,
    status: event.status ?? eventBlueprint.status,
    phaseStates: event.phaseStates ?? null,
    stageStates: event.stageStates ?? null,
    category: eventType ? eventTypeLabels[eventType] : eventBlueprint.category,
    dateRange: dateRange ?? eventBlueprint.dateRange,
    venue: isPresent(venue) ? venue : eventBlueprint.venue,
    expectedAttendance: expectedAttendance ?? eventBlueprint.expectedAttendance,
    budget: planningBudget ?? eventBlueprint.budget,
    currency: source.detail?.planningCurrency ?? eventBlueprint.currency,
    targetServices:
      totalServices > 0 ? totalServices : eventBlueprint.targetServices,
    totalServices:
      totalServices > 0 ? totalServices : eventBlueprint.totalServices,
    completedServices: event.completedServices,
    blockedServices: event.blockedServices,
    fallbackFields: Array.from(fallbackFields),
    services: eventBlueprint.services,
  };
}
