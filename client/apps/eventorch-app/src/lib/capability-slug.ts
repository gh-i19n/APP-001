import type { EventCapability } from "@/modules/events/types/corporate-planning";
import { CAPABILITY_ORDER } from "@/modules/events/types/tools";

export function toCapabilitySlug(capability: EventCapability): string {
  return capability.toLowerCase().replace(/_/g, "-");
}

export function fromCapabilitySlug(slug: string): EventCapability | null {
  return CAPABILITY_ORDER.find((cap) => toCapabilitySlug(cap) === slug) ?? null;
}
