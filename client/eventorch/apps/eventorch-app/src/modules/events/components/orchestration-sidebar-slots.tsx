import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { FallbackValue } from './fallback-value';
import type { EventBlueprint, ServiceTiming } from '../types/orchestration';

interface OrchestrationSidebarHeaderProperties {
  readonly blueprint: EventBlueprint;
}

interface OrchestrationSidebarFooterProperties {
  readonly blueprint: EventBlueprint;
  readonly onLogout: () => void;
}

export function OrchestrationSidebarHeader({
  blueprint,
}: OrchestrationSidebarHeaderProperties) {
  return (
    <div className="flex w-full items-center gap-3 px-2 py-1">
      <div className="grid size-9 place-items-center rounded-md bg-secondary font-serif text-xl italic text-secondary-foreground">
        e
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-sidebar-foreground">
          Eventorch
        </p>
        <FallbackValue
          className="block truncate text-xs"
          isFallback={blueprint.fallbackFields.includes('organizer')}
        >
          {blueprint.organizer}
        </FallbackValue>
      </div>
    </div>
  );
}

export function OrchestrationSidebarFooter({
  blueprint,
  onLogout,
}: OrchestrationSidebarFooterProperties) {
  const timingCounts: Record<ServiceTiming, number> = {
    EVENT_DAY: 0,
    HYBRID: 0,
    POST_EVENT: 0,
    PRE_EVENT: 0,
  };

  for (const service of blueprint.services) {
    timingCounts[service.timing] += 1;
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-sidebar-foreground/10 bg-sidebar-foreground/5 p-3">
        <p className="text-xs uppercase tracking-wide text-sidebar-foreground/50">
          Current event
        </p>
        <p className="mt-2 truncate text-sm font-semibold text-sidebar-foreground">
          {blueprint.name}
        </p>
        <p className="mt-1 text-xs text-sidebar-foreground/60">
          <FallbackValue
            isFallback={blueprint.fallbackFields.includes('dateRange')}
          >
            {blueprint.dateRange}
          </FallbackValue>{' '}
          / {blueprint.totalServices} services
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge variant="info">Pre / {timingCounts.PRE_EVENT}</Badge>
          <Badge variant="warning">
            Day / {timingCounts.EVENT_DAY + timingCounts.HYBRID}
          </Badge>
          <Badge variant="danger">Post / {timingCounts.POST_EVENT}</Badge>
        </div>
      </div>
      <Button
        className="w-full justify-start"
        onClick={onLogout}
        variant="ghost"
      >
        <Icon name="LogoutCurve" size={16} />
        Sign out
      </Button>
    </div>
  );
}
