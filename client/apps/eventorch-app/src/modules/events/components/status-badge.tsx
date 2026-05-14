import { Badge } from '@eventorch/ui/components/badge';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { serviceStatusLabels } from '../_views/orchestration-dashboard/data';
import { statusTone } from '../_views/orchestration-dashboard/helpers';
import type { ServiceStatus } from '../types/orchestration';

export function StatusBadge({ status }: { readonly status: ServiceStatus }) {
  return (
    <Badge className="gap-1.5 px-2.5 py-1" variant={statusTone[status]}>
      <Icon className="fill-current" name="Circle" size={8} />
      {serviceStatusLabels[status]}
    </Badge>
  );
}
