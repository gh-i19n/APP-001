import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { cn, formatInitials } from '@eventorch/ui/lib/utils';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { FallbackValue } from './fallback-value';
import { StatusBadge } from './status-badge';
import { formatCurrency } from '../_views/orchestration-dashboard/helpers';
import type { OrchestratedService } from '../types/orchestration';

interface ServiceCardProperties {
  readonly service: OrchestratedService;
}

export function ServiceCard({ service }: ServiceCardProperties) {
  const isBlocked = service.status === 'BLOCKED';
  const isUnassigned = service.status === 'NOT_ASSIGNED';

  return (
    <Card
      className={cn(
        'rounded-lg border py-0 shadow-sm',
        isBlocked && 'border-danger-100 bg-danger-50',
        isUnassigned && 'border-dashed'
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-snug text-foreground">
              <FallbackValue isFallback={Boolean(service.isFallback)}>
                {service.name}
              </FallbackValue>
            </h3>
            <p className="mt-1 font-mono text-[0.68rem] uppercase text-muted-foreground">
              <FallbackValue
                className="font-mono uppercase"
                isFallback={Boolean(service.isFallback)}
              >
                {service.id} / {service.code}
              </FallbackValue>
            </p>
          </div>
          <StatusBadge status={service.status} />
        </div>

        <div className="mt-4 space-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Icon name="Clock" size={14} />
            <FallbackValue isFallback={Boolean(service.isFallback)}>
              {service.schedule}
            </FallbackValue>
          </div>
          <div className="flex items-center gap-2">
            <Icon name="Diagram" size={14} />
            <span>
              {service.dependencyIds.length
                ? `Depends on ${service.dependencyIds.join(', ')}`
                : 'No upstream dependency'}
            </span>
          </div>
        </div>

        {service.blocker ? (
          <p className="mt-3 rounded-md border border-danger-100 bg-card px-3 py-2 text-xs text-danger">
            {service.blocker}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-1.5">
          {service.deliverables.slice(0, 3).map((deliverable) => (
            <Badge key={deliverable} className="px-2 py-1" variant="outline">
              <Icon name="DocumentText" size={12} />
              {deliverable}
            </Badge>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3">
          <ProviderLabel
            isFallback={Boolean(service.isFallback)}
            provider={service.provider}
          />
          <FallbackValue
            className="font-mono text-xs"
            isFallback={Boolean(service.isFallback)}
          >
            {service.budget === null
              ? 'Budget TBD'
              : formatCurrency(service.budget)}
          </FallbackValue>
        </div>
      </CardContent>
    </Card>
  );
}

function ProviderLabel({
  isFallback,
  provider,
}: {
  readonly isFallback: boolean;
  readonly provider: string | null;
}) {
  if (!provider) {
    return (
      <FallbackValue className="text-xs italic" isFallback={isFallback}>
        No provider
      </FallbackValue>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-default text-[0.68rem] font-semibold text-default-foreground">
        {formatInitials(provider)}
      </span>
      <FallbackValue className="truncate text-xs" isFallback={isFallback}>
        {provider}
      </FallbackValue>
    </div>
  );
}
