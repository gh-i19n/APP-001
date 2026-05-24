import type { PlanAgentDraft } from "../services/plan-engine.service";
import type {
  CreateEventPayload,
  EventType,
  PlanComplexity,
} from "../types/orchestration";

const pendingPlanAgentDraftKey = "eventorch.plan-agent.pending-draft.v1";

const eventNameFromType: Record<EventType, string> = {
  CONFERENCE: "Conference event",
  CORPORATE_EVENT: "Corporate event",
  FESTIVAL: "Festival event",
  INTERNAL_OPS: "Internal ops event",
  OTHER: "Event",
  PRODUCT_LAUNCH: "Product launch event",
  TRAINING_BOOTCAMP: "Training bootcamp",
  WEDDING: "Wedding event",
  WORKSHOP: "Workshop event",
};

interface PendingPlanAgentDraftRecord {
  readonly draft: PlanAgentDraft;
  readonly savedAt: string;
}

const eventTypes = new Set<EventType>([
  "CONFERENCE",
  "CORPORATE_EVENT",
  "FESTIVAL",
  "INTERNAL_OPS",
  "OTHER",
  "PRODUCT_LAUNCH",
  "TRAINING_BOOTCAMP",
  "WEDDING",
  "WORKSHOP",
]);

const complexities = new Set<PlanComplexity>([
  "COMPREHENSIVE",
  "SIMPLE",
  "STANDARD",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

const isNullableNumber = (value: unknown): value is number | null =>
  value === null || (typeof value === "number" && Number.isFinite(value));

const isPlanAgentDraft = (value: unknown): value is PlanAgentDraft => {
  if (!isRecord(value)) return false;

  const eventType = value.eventType;
  const complexity = value.complexity;

  return (
    (eventType === null ||
      (typeof eventType === "string" &&
        eventTypes.has(eventType as EventType))) &&
    isNullableString(value.eventName) &&
    isNullableString(value.location) &&
    isNullableNumber(value.attendeeCount) &&
    isNullableNumber(value.planningBudget) &&
    isNullableString(value.eventDate) &&
    (complexity === null ||
      (typeof complexity === "string" &&
        complexities.has(complexity as PlanComplexity))) &&
    Array.isArray(value.customServices) &&
    value.customServices.every((service) => typeof service === "string")
  );
};

const canUseStorage = (): boolean => typeof window !== "undefined";

export function savePendingPlanAgentDraft(draft: PlanAgentDraft): void {
  if (!canUseStorage()) return;

  const record: PendingPlanAgentDraftRecord = {
    draft,
    savedAt: new Date().toISOString(),
  };

  window.localStorage.setItem(pendingPlanAgentDraftKey, JSON.stringify(record));
}

export function readPendingPlanAgentDraft(): PlanAgentDraft | null {
  if (!canUseStorage()) return null;

  const raw = window.localStorage.getItem(pendingPlanAgentDraftKey);
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isPlanAgentDraft(parsed.draft)) {
      clearPendingPlanAgentDraft();
      return null;
    }

    return parsed.draft;
  } catch {
    clearPendingPlanAgentDraft();
    return null;
  }
}

export function clearPendingPlanAgentDraft(): void {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(pendingPlanAgentDraftKey);
}

export function buildPlanAgentEventPayload(
  draft: PlanAgentDraft,
): CreateEventPayload {
  return {
    name: draft.eventName ?? (draft.eventType
      ? (eventNameFromType[draft.eventType] ?? "Planned event")
      : "Planned event"),
    description: "Planned via Eventorch Plan Engine",
    eventType: draft.eventType ?? undefined,
    venueName: draft.location ?? undefined,
    startDate: draft.eventDate ?? undefined,
    attendeeCount: draft.attendeeCount ?? undefined,
    planningBudget: draft.planningBudget ?? undefined,
  };
}

export function buildPlanAgentGeneratePayload(draft: PlanAgentDraft): {
  readonly attendeeCount?: number;
  readonly complexity: PlanComplexity;
  readonly planningBudget?: number;
} {
  return {
    attendeeCount: draft.attendeeCount ?? undefined,
    complexity: draft.complexity ?? "STANDARD",
    planningBudget: draft.planningBudget ?? undefined,
  };
}
