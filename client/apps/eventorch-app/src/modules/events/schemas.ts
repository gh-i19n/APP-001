import { z } from 'zod';
import type { EventType, ProviderCategory } from './types/orchestration';

const PROVIDER_CATEGORY_VALUES = [
  'CATERING',
  'AUDIO_VISUAL',
  'SECURITY',
  'DECORATION',
  'PHOTOGRAPHY',
  'VIDEOGRAPHY',
  'TRANSPORTATION',
  'VENUE',
  'ENTERTAINMENT',
  'STAFFING',
  'PRINTING',
  'MARKETING',
  'TECHNOLOGY',
  'LOGISTICS',
  'OTHER',
] as const satisfies readonly ProviderCategory[];

const EVENT_TYPE_VALUES = [
  'CORPORATE_EVENT',
  'CONFERENCE',
  'WEDDING',
  'TRAINING_BOOTCAMP',
  'PRODUCT_LAUNCH',
  'WORKSHOP',
  'FESTIVAL',
  'INTERNAL_OPS',
  'OTHER',
] as const satisfies readonly EventType[];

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
  category: z.enum(PROVIDER_CATEGORY_VALUES, {
    errorMap: () => ({ message: 'Category is required.' }),
  }),
  location: z.string().trim().min(1, 'Location is required.'),
  eventTypes: z
    .array(z.enum(EVENT_TYPE_VALUES))
    .min(1, 'Select at least one event type.'),
  contactEmail: z
    .string()
    .trim()
    .email('Enter a valid email.')
    .or(z.literal(''))
    .optional(),
  contactPhone: z.string().trim().max(30, 'Phone is too long.').optional(),
  description: z.string().trim().optional(),
  website: z
    .string()
    .trim()
    .url('Enter a valid URL (https://…).')
    .or(z.literal(''))
    .optional(),
  rating: z.number().int().min(1, 'Min 1.').max(5, 'Max 5.').optional(),
});

export type QuickAddProviderFormData = z.infer<typeof quickAddProviderSchema>;
