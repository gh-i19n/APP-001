import { Badge } from '@eventorch/ui/components/badge';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { serviceStatusLabels } from '../_views/orchestration-dashboard/data';
import { statusTone } from '../_views/orchestration-dashboard/helpers';
import type { ServiceStatus } from '../types/orchestration';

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
    status === 'NOT_ASSIGNED'
      ? hasProvider
        ? 'Awaiting response'
        : 'Needs provider'
      : status === 'ASSIGNED'
        ? 'Provider accepted'
        : serviceStatusLabels[status];
  const tone =
    status === 'NOT_ASSIGNED' && hasProvider ? 'warning' : statusTone[status];

  return (
    <Badge className="gap-1.5 px-2.5 py-1" variant={tone}>
      <Icon className="fill-current" name="Circle" size={8} />
      {label}
    </Badge>
  );
}
