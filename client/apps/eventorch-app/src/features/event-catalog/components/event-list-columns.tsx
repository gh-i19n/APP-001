import {
  deriveCurrentStage,
  resolveStageStates,
  type EventStageSlug,
} from "@/features/event-workspace/utilities/event-navigation";
import type { EventApiListItem } from "@eventorch/api/contracts/orchestration";

/**
 * The five lifecycle stages (Concept → Closeout) plus Cancelled. This is the
 * planner-facing lifecycle label and filter, not the raw persisted `status`
 * enum — it is derived from the event's stage states below.
 */
export type LifecycleStatus =
  | "CONCEPT"
  | "COORDINATION"
  | "CONTROL"
  | "CULMINATION"
  | "CLOSEOUT"
  | "CANCELLED";

/** Tailwind classes for the small stage pill shown next to each event name. */
export const statusPill: Record<LifecycleStatus, string> = {
  CONCEPT: "bg-primary-subtle border-transparent text-primary",
  COORDINATION: "bg-warning-subtle border-transparent text-warning",
  CONTROL: "bg-danger-subtle border-transparent text-danger",
  CULMINATION: "bg-primary-subtle border-transparent text-primary",
  CLOSEOUT: "bg-success-subtle border-transparent text-success",
  CANCELLED: "bg-surface-subtle border-border text-foreground-muted",
};

/**
 * Derives which lifecycle stage an event currently sits in by asking the
 * stage-state model which stage is "current". A cancelled event short-circuits
 * to CANCELLED regardless of its stage states.
 */
export function getEventLifecycleStatus(
  item: EventApiListItem,
): LifecycleStatus {
  if (item.status === "CANCELLED") return "CANCELLED";
  const stage = deriveCurrentStage(
    resolveStageStates(item.stageStates, item.status),
  );
  const map: Record<EventStageSlug, LifecycleStatus> = {
    concept: "CONCEPT",
    coordination: "COORDINATION",
    control: "CONTROL",
    culmination: "CULMINATION",
    closeout: "CLOSEOUT",
  };
  return map[stage];
}

/** Human-readable label for a lifecycle status; falls back to an em-dash. */
export function getEventStatusLabel(status?: string | null) {
  switch (status) {
    case "CONCEPT":
      return "Concept";
    case "COORDINATION":
      return "Coordination";
    case "CONTROL":
      return "Control";
    case "CULMINATION":
      return "Culmination";
    case "CLOSEOUT":
      return "Closeout";
    case "CANCELLED":
      return "Cancelled";
    default:
      return "\u2014";
  }
}
