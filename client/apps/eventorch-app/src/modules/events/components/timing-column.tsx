import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { cn } from '@eventorch/ui/lib/utils';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { ServiceCard } from './service-card';
import { timingLabels } from '../_views/orchestration-dashboard/data';
import {
  countByStatus,
  timingTone,
} from '../_views/orchestration-dashboard/helpers';
import type {
  OrchestratedService,
  ServiceTiming,
} from '../types/orchestration';

interface TimingColumnProperties {
  readonly timing: ServiceTiming;
  readonly services: readonly OrchestratedService[];
}

export function TimingColumn({ services, timing }: TimingColumnProperties) {
  const tone = timingTone[timing];

  return (
    <section className={cn('rounded-lg border p-4', tone.shell)}>
      <header className="border-b border-current/15 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={cn('font-mono text-xs font-semibold', tone.accent)}>
              {timing.replace('_', ' ')}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">
              {timingLabels[timing]}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">{tone.label}</p>
          </div>
          <div className="text-right">
            <p className="font-serif text-4xl leading-none">
              {services.length}
            </p>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              services
            </p>
          </div>
        </div>
        <StatusSummary services={services} />
      </header>

      <div className="mt-4 grid gap-3">
        {services.map((service) => (
          <ServiceCard key={service.id} service={service} />
        ))}
        <Button className="border-dashed" type="button" variant="outline">
          <Icon name="Plus" size={16} />
          Add {timingLabels[timing].toLowerCase()} service
        </Button>
      </div>
    </section>
  );
}

function StatusSummary({
  services,
}: {
  readonly services: readonly OrchestratedService[];
}) {
  const confirmed = countByStatus(services, 'CONFIRMED');
  const assigned = countByStatus(services, 'ASSIGNED');
  const awaitingResponse = services.filter(
    (service) => service.status === 'NOT_ASSIGNED' && service.provider
  ).length;
  const needsProvider = services.filter(
    (service) => service.status === 'NOT_ASSIGNED' && !service.provider
  ).length;
  const blocked = countByStatus(services, 'BLOCKED');

  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {confirmed ? (
        <Badge variant="success">{confirmed} confirmed</Badge>
      ) : null}
      {assigned ? (
        <Badge variant="info">{assigned} provider accepted</Badge>
      ) : null}
      {awaitingResponse ? (
        <Badge variant="warning">{awaitingResponse} awaiting response</Badge>
      ) : null}
      {needsProvider ? (
        <Badge variant="outline">{needsProvider} provider needed</Badge>
      ) : null}
      {blocked ? <Badge variant="danger">{blocked} blocked</Badge> : null}
    </div>
  );
}
