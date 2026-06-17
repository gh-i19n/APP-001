const contradictionFieldLabels: Record<string, string> = {
  "eventIdentity.eventName": "Event name",
  "eventIdentity.hostOrganisation": "Host organisation",
  "eventIdentity.dates": "Event dates",
  "eventIdentity.duration": "Duration",
  "eventIdentity.eventType": "Event type",
  "objectives.primaryObjective": "Primary objective",
  "objectives.successCriteria": "Success criteria",
  "audience.expectedAttendance": "Expected attendance",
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

function contradictionLabel(fieldPath: string): string {
  return contradictionFieldLabels[fieldPath] ?? fieldPath;
}

function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

export function contradictionSummary(item: ContradictionEntry): string {
  const resolution = item.resolution?.trim();
  if (resolution) return resolution;

  const firstValue = hasValue(item.value1)
    ? ` is listed as “${String(item.value1)}”`
    : "";
  const secondField = item.field2
    ? `, but ${contradictionLabel(item.field2)}${
        hasValue(item.value2) ? ` is “${String(item.value2)}”` : ""
      }`
    : "";

  return `${contradictionLabel(item.field1 ?? "")}${firstValue}${secondField}.`;
}
