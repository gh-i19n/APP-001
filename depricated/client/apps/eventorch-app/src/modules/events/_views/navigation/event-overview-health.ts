import type { EventorchService } from "../dashboards/shared/design-types";

type ServiceHealthInput = Pick<EventorchService, "tone">;

export function summarizeServiceHealth(
  services: readonly ServiceHealthInput[],
) {
  return {
    onTrack: services.filter((service) => service.tone === "ok").length,
    atRisk: services.filter((service) => service.tone === "risk").length,
  };
}
