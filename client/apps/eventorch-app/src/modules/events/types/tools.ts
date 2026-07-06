import type { EventCapability } from "./corporate-planning";

export interface EventToolView {
  readonly toolId: string;
  readonly displayName: string;
  readonly description: string;
  readonly capability: EventCapability;
  readonly active: boolean;
  readonly activatedBy: string | null;
  readonly activatedAt: string | null;
}

/** Tools grouped by capability — convenience shape for the tool grid UI */
export interface CapabilityToolGroup {
  readonly capability: EventCapability;
  readonly tools: readonly EventToolView[];
}

export const CAPABILITY_LABELS: Record<EventCapability, string> = {
  EVENT_DEFINITION: "Event Definition",
  PROGRAMME_AND_EXPERIENCE: "Programme & Experience",
  VENUE_AND_PRODUCTION: "Venue & Production",
  GUEST_MANAGEMENT: "Guest Management",
  HOSPITALITY_AND_TRAVEL: "Hospitality & Travel",
  MARKETING_AND_COMMS: "Marketing & Comms",
  COMMERCIAL_AND_PROCUREMENT: "Commercial & Procurement",
  RISK_AND_COMPLIANCE: "Risk & Compliance",
  TEAM_AND_DELIVERY: "Team & Delivery",
};

export const CAPABILITY_ORDER: readonly EventCapability[] = [
  "EVENT_DEFINITION",
  "PROGRAMME_AND_EXPERIENCE",
  "VENUE_AND_PRODUCTION",
  "GUEST_MANAGEMENT",
  "HOSPITALITY_AND_TRAVEL",
  "MARKETING_AND_COMMS",
  "COMMERCIAL_AND_PROCUREMENT",
  "RISK_AND_COMPLIANCE",
  "TEAM_AND_DELIVERY",
];

/** Group a flat tool list by capability, preserving CAPABILITY_ORDER */
export function groupToolsByCapability(
  tools: readonly EventToolView[],
): CapabilityToolGroup[] {
  const grouped = new Map<EventCapability, EventToolView[]>();
  for (const tool of tools) {
    const existing = grouped.get(tool.capability) ?? [];
    existing.push(tool);
    grouped.set(tool.capability, existing);
  }
  return CAPABILITY_ORDER.filter((cap) => grouped.has(cap)).map((cap) => ({
    capability: cap,
    tools: grouped.get(cap)!,
  }));
}
