import type {
  EventType,
  ProviderCategory,
} from "@eventorch/api/contracts/orchestration";
import { z } from "zod";

const PROVIDER_CATEGORY_VALUES = [
  "CATERING",
  "AUDIO_VISUAL",
  "SECURITY",
  "DECORATION",
  "PHOTOGRAPHY",
  "VIDEOGRAPHY",
  "TRANSPORTATION",
  "VENUE",
  "ENTERTAINMENT",
  "STAFFING",
  "PRINTING",
  "MARKETING",
  "TECHNOLOGY",
  "LOGISTICS",
  "OTHER",
] as const satisfies readonly ProviderCategory[];

// The two event kinds. Derived from the Understanding of the Brief rather than
// chosen, so this validates what the server sends back rather than offering a
// menu — see the EventType union in types/orchestration.ts.
const EVENT_TYPE_VALUES = [
  "CORPORATE_EVENT",
  "SOCIAL_EVENT",
] as const satisfies readonly EventType[];

export const addServiceSchema = z.object({
  name: z.string().trim().min(1, "Service name is required."),
  timing: z.enum(["PRE_EVENT", "EVENT_DAY", "HYBRID", "POST_EVENT"]),
  providerId: z.string().nullable().optional(),
  provider: z.string().optional(),
  budget: z
    .number()
    .min(0, "Budget must be 0 or greater.")
    .nullable()
    .optional(),
  scheduleStart: z.string().optional(),
  scheduleEnd: z.string().optional(),
  deliverables: z.string().optional(),
  notes: z.string().optional(),
});

export type AddServiceFormData = z.infer<typeof addServiceSchema>;

const createEventFieldsSchema = z.object({
  name: z.string().trim().min(1, "Event name is required."),
  eventType: z.enum(EVENT_TYPE_VALUES).optional(),
  venueName: z.string().optional(),
  venueAddress: z.string().optional(),
  timezone: z.string().optional(),
  startDate: z.string().min(1, "Start date is required."),
  endDate: z.string().optional(),
  description: z.string().optional(),
  attendeeCount: z.coerce
    .number()
    .int("Use a whole number of attendees.")
    .min(1, "Enter at least 1 attendee.")
    .max(1_000_000, "Attendee count must be 1,000,000 or less.")
    .optional(),
  planningBudget: z.coerce.number().min(0).optional(),
  corporateClient: z.string().optional(),
  leadPlannerName: z.string().optional(),
  leadPlannerId: z.string().optional(),
  planningDeadline: z.string().optional(),
  planningCurrency: z.string().max(3, "Use ISO 4217 code, e.g. USD").optional(),
});

export const createEventSchema = createEventFieldsSchema.refine(
  ({ startDate, endDate }) => !endDate || !startDate || endDate >= startDate,
  {
    path: ["endDate"],
    message: "End date must be on or after the start date.",
  },
);

export type CreateEventFormData = z.infer<typeof createEventSchema>;
export type CreateEventFormInput = z.input<typeof createEventSchema>;

export const updateEventSchema = createEventFieldsSchema
  .partial()
  .refine(
    ({ startDate, endDate }) => !endDate || !startDate || endDate >= startDate,
    {
      path: ["endDate"],
      message: "End date must be on or after the start date.",
    },
  );

export type UpdateEventFormData = z.infer<typeof updateEventSchema>;
export type UpdateEventFormInput = z.input<typeof updateEventSchema>;

export const quickAddProviderSchema = z.object({
  name: z.string().trim().min(1, "Provider name is required."),
  category: z.enum(PROVIDER_CATEGORY_VALUES, {
    error: "Category is required.",
  }),
  location: z.string().trim().min(1, "Location is required."),
  eventTypes: z
    .array(z.enum(EVENT_TYPE_VALUES))
    .min(1, "Select at least one event type."),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid email.")
    .or(z.literal(""))
    .optional(),
  contactPhone: z.string().trim().max(30, "Phone is too long.").optional(),
  description: z.string().trim().optional(),
  website: z
    .string()
    .trim()
    .url("Enter a valid URL (https://…).")
    .or(z.literal(""))
    .optional(),
  rating: z.number().int().min(1, "Min 1.").max(5, "Max 5.").optional(),
});

export type QuickAddProviderFormData = z.infer<typeof quickAddProviderSchema>;
