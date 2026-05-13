import { Input } from '@eventorch/ui/components/input';
import { ThemeSwitcher } from '@eventorch/ui/components/theme-switcher';
import { DashboardHeader } from '@eventorch/ui/lib/dashboard';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { FallbackValue } from './fallback-value';
import type { EventBlueprint } from '../types/orchestration';

interface OrchestrationDashboardHeaderProperties {
  readonly blueprint: EventBlueprint;
  readonly isFetching: boolean;
}

export function OrchestrationDashboardHeader({
  blueprint,
  isFetching,
}: OrchestrationDashboardHeaderProperties) {
  return (
    <div className="border-b bg-card/80 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
      <DashboardHeader
        actionComponent={<HeaderActions />}
        icon={<Icon name="Diagram" size={22} />}
        subtitle={<HeaderMeta blueprint={blueprint} isFetching={isFetching} />}
        title="Planner-facing service orchestration"
        titleClassName="text-2xl font-semibold"
      />
    </div>
  );
}

function HeaderActions() {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative min-w-0 sm:w-80">
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          name="Search"
          size={16}
        />
        <Input
          aria-label="Search services, providers, deliverables"
          className="pl-9"
          placeholder="Search services, providers, deliverables"
        />
      </div>
      <ThemeSwitcher />
    </div>
  );
}

function HeaderMeta({
  blueprint,
  isFetching,
}: {
  readonly blueprint: EventBlueprint;
  readonly isFetching: boolean;
}) {
  const isFallback = blueprint.fallbackFields.length > 0;

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <span>Events</span>
      <span>/</span>
      <span className="font-medium text-foreground">{blueprint.name}</span>
      <span>/</span>
      <span className="font-semibold text-foreground">Planning</span>
      {isFetching ? (
        <>
          <span>/</span>
          <span>Syncing</span>
        </>
      ) : null}
      {isFallback ? (
        <>
          <span>/</span>
          <FallbackValue isFallback={true}>Defaults applied</FallbackValue>
        </>
      ) : null}
    </div>
  );
}
