import { z } from "zod";
export const supplierProposalSchema = z.object({
  amount: z.coerce
    .number()
    .finite()
    .positive("Enter a price greater than zero."),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Enter a three-letter currency code."),
  deliverySummary: z
    .string()
    .trim()
    .min(1, "Describe what is included in your quote."),
  terms: z
    .string()
    .trim()
    .transform((value) => value || null),
});
export const supplierRequestSchema = z.object({
  supplierName: z.string(),
  eventName: z.string(),
  eventDate: z.string().nullable(),
  venueAddress: z.string().nullable(),
  title: z.string(),
  scope: z.string(),
  evaluationCriteria: z.string(),
  preferredCurrency: z.string().nullable(),
  responseDeadline: z.string().nullable(),
  eventTimezone: z.string().nullable().optional(),
  eventTimezoneConfigured: z.boolean().optional(),
  responseDeadlineState: z.string().optional(),
  responseStatus: z.string(),
  canRespond: z.boolean(),
});
export type SupplierProposal = z.infer<typeof supplierProposalSchema>;
