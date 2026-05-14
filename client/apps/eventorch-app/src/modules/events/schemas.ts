import { z } from 'zod';

export const addServiceSchema = z.object({
  name: z.string().trim().min(1, 'Service name is required.'),
  timing: z.enum(['PRE_EVENT', 'EVENT_DAY', 'HYBRID', 'POST_EVENT']),
  providerId: z.string().nullable().optional(),
  provider: z.string().optional(),
  budget: z.number().min(0, 'Budget must be 0 or greater.').nullable().optional(),
  scheduleStart: z.string().optional(),
  scheduleEnd: z.string().optional(),
  deliverables: z.string().optional(),
  notes: z.string().optional(),
});

export type AddServiceFormData = z.infer<typeof addServiceSchema>;

export const createEventSchema = z.object({
  name: z.string().trim().min(1, 'Event name is required.'),
  eventType: z.enum([
    'CORPORATE_EVENT',
    'CONFERENCE',
    'FESTIVAL',
    'INTERNAL_OPS',
    'PRODUCT_LAUNCH',
    'TRAINING_BOOTCAMP',
    'WEDDING',
    'WORKSHOP',
    'OTHER',
  ]).optional(),
  venueName: z.string().optional(),
  venueAddress: z.string().optional(),
  timezone: z.string().optional(),
  startDate: z.string().min(1, 'Start date is required.'),
  endDate: z.string().optional(),
  description: z.string().optional(),
});

export type CreateEventFormData = z.infer<typeof createEventSchema>;

export const quickAddProviderSchema = z.object({
  name: z.string().trim().min(1, 'Provider name is required.'),
  category: z.string().min(1, 'Category is required.'),
  location: z.string().trim().min(1, 'Location is required.'),
});

export type QuickAddProviderFormData = z.infer<typeof quickAddProviderSchema>;
