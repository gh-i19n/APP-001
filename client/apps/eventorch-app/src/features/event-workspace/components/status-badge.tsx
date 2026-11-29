import { serviceStatusLabels } from "@/features/event-workspace/utilities/setup/data";
import { statusTone } from "@/features/event-workspace/utilities/setup/helpers";
import type { ServiceStatus } from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { StatusPill } from "@eventorch/ui/components/status-pill";

interface StatusBadgeProperties {
  readonly status: ServiceStatus;
  readonly providerId?: string | null;
  readonly providerName?: string | null;
}

export function StatusBadge({
  providerId,
  providerName,
  status,
}: StatusBadgeProperties) {
  const hasProvider = Boolean(providerId || providerName?.trim());
  const label =
    status === "NOT_ASSIGNED"
      ? hasProvider
        ? "Awaiting response"
        : "Needs provider"
      : status === "ASSIGNED"
        ? "Provider accepted"
        : serviceStatusLabels[status];
  const tone =
    status === "NOT_ASSIGNED" && hasProvider ? "warning" : statusTone[status];

  return (
    <StatusPill className="gap-1.5 px-2.5 py-1" variant={tone}>
      <Icon className="fill-current" name="RecordCircle" size={8} />
      {label}
    </StatusPill>
  );
}
