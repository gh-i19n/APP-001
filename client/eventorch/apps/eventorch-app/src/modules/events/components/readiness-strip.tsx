import { Icon } from '@eventorch/ui/lib/icons/icon';
import { MetricCard } from './metric-card';
import {
  calculateReadiness,
  countByStatus,
  formatCurrency,
} from '../_views/orchestration-dashboard/helpers';
import type { EventBlueprint } from '../types/orchestration';

export function ReadinessStrip({
  blueprint,
}: {
  readonly blueprint: EventBlueprint;
}) {
  const services = blueprint.services;
  const blocked = Math.max(
    blueprint.blockedServices,
    countByStatus(services, 'BLOCKED')
  );
  const assigned = countByStatus(services, 'ASSIGNED');
  const confirmed = countByStatus(services, 'CONFIRMED');
  const unassigned = countByStatus(services, 'NOT_ASSIGNED');
  const readiness = calculateReadiness(blueprint);
  const totalServices = blueprint.totalServices;

  return (
    <section
      aria-label="Service readiness overview"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      <MetricCard
        detail={`${totalServices} of ${blueprint.targetServices} planned`}
        icon={
          <Icon className="text-muted-foreground" name="Element3" size={16} />
        }
        label="Services"
        progress={Math.min(
          (totalServices / blueprint.targetServices) * 100,
          100
        )}
        value={String(totalServices)}
      />
      <MetricCard
        detail={`${assigned} provider scopes in flight`}
        icon={<Icon name="Profile2User" size={16} />}
        label="Assigned"
        tone="info"
        value={String(assigned)}
      />
      <MetricCard
        detail={`${confirmed} service scopes locked`}
        icon={<Icon name="CheckCircle2" size={16} />}
        label="Confirmed"
        tone="success"
        value={String(confirmed)}
      />
      <MetricCard
        detail={`${unassigned} service scopes need assignment`}
        icon={<Icon name="Clock" size={16} />}
        label="Not assigned"
        tone="warning"
        value={String(unassigned)}
      />
      <MetricCard
        detail={`${blocked} blocker / ${readiness}% readiness / ${formatCurrency(
          blueprint.plannedSpend
        )} planned`}
        icon={<Icon name="AlertTriangle" size={16} />}
        label="Blockers"
        tone="danger"
        value={String(blocked)}
      />
    </section>
  );
}
