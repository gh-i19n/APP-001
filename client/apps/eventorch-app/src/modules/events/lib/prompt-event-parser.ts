import type { CreateEventPayload, EventType, PlanComplexity } from '../types/orchestration';
import type { GeneratePlanPayload } from '../services/plan-engine.service';

const eventTypeRules: ReadonlyArray<{
  readonly type: EventType;
  readonly patterns: readonly RegExp[];
}> = [
  { type: 'WEDDING', patterns: [/wedding/i, /bridal/i, /groom/i] },
  { type: 'CONFERENCE', patterns: [/conference/i, /summit/i, /expo/i] },
  { type: 'FESTIVAL', patterns: [/festival/i, /concert/i, /fair/i] },
  { type: 'PRODUCT_LAUNCH', patterns: [/launch/i, /product/i] },
  { type: 'TRAINING_BOOTCAMP', patterns: [/training/i, /bootcamp/i, /workshop/i] },
  { type: 'INTERNAL_OPS', patterns: [/internal/i, /offsite/i, /retreat/i] },
  { type: 'CORPORATE_EVENT', patterns: [/corporate/i, /company/i, /leadership/i, /town hall/i] },
];

const monthLookup: Readonly<Record<string, string>> = {
  january: '01',
  february: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
};

export interface ParsedEventPrompt {
  readonly event: CreateEventPayload;
  readonly plan: GeneratePlanPayload;
}

export function parseEventPrompt(prompt: string): ParsedEventPrompt {
  const normalizedPrompt = prompt.trim();
  const attendeeCount = extractAttendeeCount(normalizedPrompt);
  const eventType = extractEventType(normalizedPrompt);
  const startDate = extractDate(normalizedPrompt);
  const venueName = extractVenue(normalizedPrompt);
  const planningBudget = extractPlanningBudget(normalizedPrompt);
  const name = extractEventName(normalizedPrompt, eventType);
  const complexity = extractComplexity(normalizedPrompt, attendeeCount);

  return {
    event: {
      name,
      description: normalizedPrompt,
      eventType,
      ...(venueName ? { venueName } : {}),
      ...(startDate ? { startDate } : {}),
      ...(attendeeCount ? { attendeeCount } : {}),
      ...(planningBudget !== undefined ? { planningBudget } : {}),
    },
    plan: {
      ...(attendeeCount ? { attendeeCount } : {}),
      ...(planningBudget !== undefined ? { planningBudget } : {}),
      includeBudgetEstimates: planningBudget === undefined,
      complexity,
    },
  };
}

function extractEventType(prompt: string): EventType {
  const match = eventTypeRules.find((rule) =>
    rule.patterns.some((pattern) => pattern.test(prompt)),
  );
  return match?.type ?? 'CORPORATE_EVENT';
}

function extractAttendeeCount(prompt: string): number | undefined {
  const match = prompt.match(
    /(\d{1,6})\s*(attendees|guests|people|participants|delegates|pax)\b/i,
  );
  if (!match?.[1]) return undefined;
  const count = Number(match[1]);
  return Number.isFinite(count) && count > 0 ? count : undefined;
}

function extractPlanningBudget(prompt: string): number | undefined {
  const match = prompt.match(
    /\b(?:budget|cost|spend)\s*(?:of|is|around|about|:)?\s*\$?\s*(\d{1,12}(?:,\d{3})*(?:\.\d{1,2})?|\d{1,12}(?:\.\d{1,2})?)\b/i,
  );
  if (!match?.[1]) return undefined;
  const budget = Number(match[1].replaceAll(',', ''));
  return Number.isFinite(budget) && budget >= 0 ? budget : undefined;
}

function extractComplexity(
  prompt: string,
  attendeeCount: number | undefined,
): PlanComplexity {
  if (/simple|small|basic|minimal/i.test(prompt)) return 'SIMPLE';
  if (/comprehensive|complex|multi[-\s]?day|festival|large/i.test(prompt)) {
    return 'COMPREHENSIVE';
  }
  if (attendeeCount !== undefined && attendeeCount >= 500) return 'COMPREHENSIVE';
  if (attendeeCount !== undefined && attendeeCount <= 50) return 'SIMPLE';
  return 'STANDARD';
}

function extractDate(prompt: string): string | undefined {
  const isoMatch = prompt.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch?.[0]) return isoMatch[0];

  const monthMatch = prompt.match(
    /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:,\s*(20\d{2}))?/i,
  );
  if (!monthMatch?.[1] || !monthMatch[2]) return undefined;

  const month = monthLookup[monthMatch[1].toLowerCase()];
  const day = monthMatch[2].padStart(2, '0');
  const year = monthMatch[3] ?? String(new Date().getFullYear());
  return `${year}-${month}-${day}`;
}

function extractVenue(prompt: string): string | undefined {
  const match = prompt.match(
    /\b(?:at|in)\s+(.+?)(?=\s+(?:on|for|with|including|and)\b|[,.;]|$)/i,
  );
  if (!match?.[1]) return undefined;
  return titleCase(match[1].trim());
}

function extractEventName(prompt: string, eventType: EventType): string {
  const quoted = prompt.match(/["“]([^"”]{3,80})["”]/);
  if (quoted?.[1]) return titleCase(quoted[1].trim());

  const namedMatch = prompt.match(/\b(?:called|named)\s+([^,.]{3,80})/i);
  if (namedMatch?.[1]) return titleCase(namedMatch[1].trim());

  const forMatch = prompt.match(
    /\bfor\s+((?!\d+\s)(?:(?!\b(?:at|in|on|with|including)\b).){3,80})/i,
  );
  if (forMatch?.[1]) return titleCase(forMatch[1].trim());

  const words = prompt
    .replace(/\b(create|plan|organize|host|an?|the|event|for)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const descriptiveName = words
    .split(/\b(?:for\s+\d+|at|in|on|with|including)\b/i)[0]
    ?.trim();

  if (descriptiveName && descriptiveName.length >= 3) {
    return titleCase(descriptiveName.slice(0, 80).trim());
  }

  return titleCase(eventType.replaceAll('_', ' ').toLowerCase());
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
