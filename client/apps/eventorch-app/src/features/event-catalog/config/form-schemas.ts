import type {
  FieldSource,
  FormFieldSchema,
  FormSchemaGroup,
} from "@/features/authentication/index";
import { EVENT_TIMEZONE_OPTIONS } from "@/shared/timezone/timezone-options";
import type { FieldType, Option } from "@eventorch/ui/types/form-field";

export type { FieldSource, FormSchemaGroup };

type TextareaFieldNames = string;

export const EVENT_CURRENCY_OPTIONS = [
  { value: "GBP", label: "GBP — Pound sterling" },
  { value: "USD", label: "USD — US dollar" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "AED", label: "AED — UAE dirham" },
  { value: "NGN", label: "NGN — Nigerian naira" },
  { value: "KES", label: "KES — Kenyan shilling" },
  { value: "SGD", label: "SGD — Singapore dollar" },
  { value: "AUD", label: "AUD — Australian dollar" },
  { value: "CAD", label: "CAD — Canadian dollar" },
] as const;

const TEXTAREA_FIELD_NAMES: ReadonlySet<TextareaFieldNames> = new Set([
  "description",
  "deliverables",
  "notes",
]);

export function resolveFieldType(
  source: FieldSource,
  fieldName: string,
): FieldType {
  if (fieldName === "timezone" && source.type === "array") return "combobox";
  if (TEXTAREA_FIELD_NAMES.has(fieldName)) return "textarea";
  switch (source.type) {
    case "email":
      return "email";
    case "password":
      return "password";
    case "number":
      return "number";
    case "date":
      return "date";
    case "tel":
      return "tel";
    case "array":
      return "select";
    default:
      return "text";
  }
}

export function resolveFieldOptions(source: FieldSource): Option[] | undefined {
  if (source.type !== "array") return undefined;
  return [...source.data];
}

export function getSortedFields(
  schema: FormSchemaGroup,
  exclude?: ReadonlySet<string>,
): readonly [string, FormFieldSchema][] {
  const filter = exclude
    ? ([name]: [string, FormFieldSchema]) => !exclude.has(name)
    : () => true;
  return (Object.entries(schema.properties) as [string, FormFieldSchema][])
    .filter(filter)
    .sort(([, a], [, b]) => a["x-order"] - b["x-order"]);
}

export function isRequired(schema: FormSchemaGroup, name: string): boolean {
  return (schema.required as readonly string[]).includes(name);
}

/**
 * The ordered sections of the create-event form, used to render the 14 fields
 * as grouped sections instead of one flat wall. Every field in
 * CreateEventFormSchema carries the matching `x-group` key.
 */
export const CreateEventFormGroups: readonly {
  readonly key: string;
  readonly label: string;
  readonly description: string;
}[] = [
  {
    key: "essentials",
    label: "Essentials",
    description: "What the event is and when it runs.",
  },
  {
    key: "details",
    label: "Details",
    description: "Where it takes place, who it is for, and how many attend.",
  },
  {
    key: "planning",
    label: "Planning setup",
    description: "Who leads planning, the budget, and the target deadline.",
  },
];

/**
 * Splits the sorted schema fields into their labelled groups, preserving the
 * group order from `groups` and the `x-order` of each field inside a group.
 * Fields without an `x-group` fall into the first group so the helper is safe
 * for schemas that never opted into grouping.
 */
export function getGroupedFields(
  schema: FormSchemaGroup,
  groups: readonly {
    readonly key: string;
    readonly label: string;
    readonly description: string;
  }[],
): {
  readonly group: (typeof groups)[number];
  readonly fields: readonly [string, FormFieldSchema][];
}[] {
  const sorted = getSortedFields(schema);
  return groups
    .map((group) => ({
      group,
      fields: sorted.filter(([, field]) => field["x-group"] === group.key),
    }))
    .filter(({ fields }) => fields.length > 0);
}

export const CreateEventFormSchema: FormSchemaGroup = {
  type: "object",
  required: ["name", "startDate"],
  properties: {
    name: {
      type: "string",
      "x-label": "Event name",
      "x-order": 0,
      "x-group": "essentials",
      "x-source": { type: "text" },
      "x-description": "e.g. QBR Q3 Austin, Leadership Offsite 2026",
      minLength: 1,
      errorMessage: { minLength: "Event name is required." },
    },
    // Two values, and not really a choice: the Understanding of the Brief
    // derives this and the edit form renders it read-only. The options remain
    // so the stored value resolves to a label.
    eventType: {
      type: "string",
      "x-label": "Event type",
      "x-order": 1,
      "x-group": "essentials",
      "x-source": {
        type: "array",
        data: [
          { label: "Corporate event", value: "CORPORATE_EVENT" },
          { label: "Social event", value: "SOCIAL_EVENT" },
        ],
      },
    },
    startDate: {
      type: "string",
      "x-label": "Start date",
      "x-order": 2,
      "x-group": "essentials",
      "x-source": { type: "date", data: {} },
      errorMessage: { minLength: "Start date is required." },
    },
    endDate: {
      type: "string",
      "x-label": "End date",
      "x-order": 3,
      "x-group": "essentials",
      "x-source": { type: "date", data: {} },
    },
    venueName: {
      type: "string",
      "x-label": "Venue name",
      "x-order": 4,
      "x-group": "details",
      "x-source": { type: "text" },
      "x-description": "e.g. Austin HQ Auditorium A",
    },
    venueAddress: {
      type: "string",
      "x-label": "Venue address",
      "x-order": 5,
      "x-group": "details",
      "x-source": { type: "text" },
      "x-description": "Full address of the venue",
    },
    timezone: {
      type: "string",
      "x-label": "Timezone",
      "x-order": 6,
      "x-group": "details",
      "x-source": { type: "array", data: EVENT_TIMEZONE_OPTIONS },
      "x-description": "Select a timezone",
    },
    description: {
      type: "string",
      "x-label": "Description",
      "x-order": 7,
      "x-group": "essentials",
      "x-source": { type: "text" },
      "x-description": "Brief description of the event",
    },
    attendeeCount: {
      type: "number",
      "x-label": "On-site attendees",
      "x-order": 8,
      "x-group": "details",
      "x-source": { type: "number" },
      "x-description": "Expected number of on-site attendees",
    },
    planningBudget: {
      type: "number",
      "x-label": "Planning budget",
      "x-order": 9,
      "x-group": "planning",
      "x-source": { type: "number" },
      "x-description": "Overall planning budget amount",
    },
    corporateClient: {
      type: "string",
      "x-label": "Corporate client",
      "x-order": 10,
      "x-group": "details",
      "x-source": { type: "text" },
      "x-description": "Organisation this event is for",
    },
    leadPlannerId: {
      type: "string",
      "x-label": "Lead planner",
      "x-order": 11,
      "x-group": "planning",
      "x-source": { type: "array", data: [] },
      "x-description": "Search or select a team member",
    },
    planningDeadline: {
      type: "string",
      "x-label": "Planning deadline",
      "x-order": 12,
      "x-group": "planning",
      "x-source": { type: "date", data: {} },
      "x-description": "Target date for plan completion",
    },
    planningCurrency: {
      type: "string",
      "x-label": "Currency",
      "x-order": 13,
      "x-group": "planning",
      "x-source": { type: "array", data: [...EVENT_CURRENCY_OPTIONS] },
      "x-description": "Select the event currency",
    },
  },
};

export const QuickAddProviderFormSchema: FormSchemaGroup = {
  type: "object",
  required: ["name", "category", "location"],
  properties: {
    name: {
      type: "string",
      "x-label": "Provider name",
      "x-order": 0,
      "x-source": { type: "text" },
      "x-description": "Company or vendor name",
      minLength: 1,
      errorMessage: { minLength: "Provider name is required." },
    },
    category: {
      type: "string",
      "x-label": "Category",
      "x-order": 1,
      "x-source": {
        type: "array",
        data: [
          { label: "Catering", value: "CATERING" },
          { label: "Audio & Visual", value: "AUDIO_VISUAL" },
          { label: "Security", value: "SECURITY" },
          { label: "Decoration", value: "DECORATION" },
          { label: "Photography", value: "PHOTOGRAPHY" },
          { label: "Videography", value: "VIDEOGRAPHY" },
          { label: "Transportation", value: "TRANSPORTATION" },
          { label: "Venue", value: "VENUE" },
          { label: "Entertainment", value: "ENTERTAINMENT" },
          { label: "Staffing", value: "STAFFING" },
          { label: "Printing", value: "PRINTING" },
          { label: "Marketing", value: "MARKETING" },
          { label: "Technology", value: "TECHNOLOGY" },
          { label: "Logistics", value: "LOGISTICS" },
          { label: "Other", value: "OTHER" },
        ],
      },
    },
    location: {
      type: "string",
      "x-label": "Location",
      "x-order": 2,
      "x-source": { type: "text" },
      "x-description": "City, State",
      minLength: 1,
      errorMessage: { minLength: "Location is required." },
    },
    contactEmail: {
      type: "string",
      "x-label": "Contact email",
      "x-order": 3,
      "x-source": { type: "email" },
      "x-description": "Optional",
    },
    contactPhone: {
      type: "string",
      "x-label": "Contact phone",
      "x-order": 4,
      "x-source": { type: "tel" },
      "x-description": "Optional",
    },
    website: {
      type: "string",
      "x-label": "Website",
      "x-order": 5,
      "x-source": { type: "text" },
      "x-description": "https://…",
    },
    rating: {
      type: "number",
      "x-label": "Rating (1–5)",
      "x-order": 6,
      "x-source": { type: "number" },
      "x-description": "Optional",
    },
    description: {
      type: "string",
      "x-label": "Description",
      "x-order": 7,
      "x-source": { type: "text" },
      "x-description": "Brief notes about this provider",
    },
  },
};

export const AddServiceFormSchema: FormSchemaGroup = {
  type: "object",
  required: ["name"],
  properties: {
    name: {
      type: "string",
      "x-label": "Service name",
      "x-order": 0,
      "x-source": { type: "text" },
      "x-description": "e.g. Catering, Sound system, Decoration",
      minLength: 1,
      errorMessage: { minLength: "Service name is required." },
    },
    timing: {
      type: "string",
      "x-label": "Timing class",
      "x-order": 1,
      "x-source": {
        type: "array",
        data: [
          { label: "Pre-event (setup & prep)", value: "PRE_EVENT" },
          { label: "Hybrid (spans pre + event day)", value: "HYBRID" },
          { label: "Event day (during the event)", value: "EVENT_DAY" },
          { label: "Post-event (teardown & follow-up)", value: "POST_EVENT" },
        ],
      },
      "x-description": "When does this service run relative to the event?",
    },
    scheduleStart: {
      type: "string",
      "x-label": "Schedule start",
      "x-order": 2,
      "x-source": { type: "date", data: {} },
    },
    scheduleEnd: {
      type: "string",
      "x-label": "Schedule end",
      "x-order": 3,
      "x-source": { type: "date", data: {} },
    },
    notes: {
      type: "string",
      "x-label": "Notes",
      "x-order": 4,
      "x-source": { type: "text" },
      "x-description": "Any additional context...",
    },
    deliverables: {
      type: "string",
      "x-label": "Deliverables",
      "x-order": 5,
      "x-source": { type: "text" },
      "x-description": "One deliverable per line",
    },
    budget: {
      type: "number",
      "x-label": "Budget (USD)",
      "x-order": 6,
      "x-source": { type: "number" },
      "x-description": "0",
    },
  },
};
