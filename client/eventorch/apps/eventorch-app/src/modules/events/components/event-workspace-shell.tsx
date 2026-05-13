'use client';

import {
  DashboardShell,
  type DashboardNavItem,
} from '@eventorch/ui/lib/dashboard';
import { useLogout } from '@/modules/auth/hooks/use-logout';
import { LifecycleRail } from './lifecycle-rail';
import { OrchestrationDashboardHeader } from './orchestration-dashboard-header';
import {
  OrchestrationSidebarFooter,
  OrchestrationSidebarHeader,
} from './orchestration-sidebar-slots';
import { eventBlueprint as fallbackBlueprint } from '../_views/orchestration-dashboard/data';
import { usePlannerEventBlueprint } from '../hooks/use-planner-event';
import type { EventBlueprint, EventStatus } from '../types/orchestration';
import type { ReactNode } from 'react';

export type EventPrimaryNavigation =
  | 'events'
  | 'providers'
  | 'services'
  | 'dependencies';

interface EventWorkspaceShellProperties {
  readonly activePrimary: EventPrimaryNavigation;
  readonly activeStage: EventStatus;
  readonly children: (context: {
    readonly blueprint: EventBlueprint;
    readonly isFetching: boolean;
  }) => ReactNode;
}

const primaryNavItems: ReadonlyArray<
  Omit<DashboardNavItem, 'isActive'> & { readonly key: EventPrimaryNavigation }
> = [
  { key: 'events', name: 'Events', url: '/events', icon: 'Calendar' },
  {
    key: 'providers',
    name: 'Providers',
    url: '/events/providers',
    icon: 'People',
  },
  {
    key: 'services',
    name: 'Service library',
    url: '/events/services',
    icon: 'FolderOpen',
  },
  {
    key: 'dependencies',
    name: 'Dependencies',
    url: '/events/dependencies',
    icon: 'Diagram',
  },
];

const stageNavItems: ReadonlyArray<
  Omit<DashboardNavItem, 'isActive'> & { readonly key: EventStatus }
> = [
  { key: 'PLANNING', name: 'Planning', url: '/events', icon: 'DocumentText' },
  {
    key: 'COORDINATION',
    name: 'Coordination',
    url: '/events/coordination',
    icon: 'Profile2User',
  },
  {
    key: 'EXECUTION',
    name: 'Execution',
    url: '/events/execution',
    icon: 'Element3',
  },
];

export function EventWorkspaceShell({
  activePrimary,
  activeStage,
  children,
}: EventWorkspaceShellProperties) {
  const logout = useLogout();
  const { data: blueprint, isError, isFetching } = usePlannerEventBlueprint();
  const eventBlueprint = blueprint ?? fallbackBlueprint;
  const primaryNav = primaryNavItems.map(({ key, ...item }) => ({
    ...item,
    isActive: key === activePrimary,
  }));
  const stageNav = stageNavItems.map(({ key, ...item }) => ({
    ...item,
    isActive: key === activeStage,
  }));

  return (
    <DashboardShell
      showSidebarTrigger={true}
      sidebar={{
        footerContent: (
          <OrchestrationSidebarFooter
            blueprint={eventBlueprint}
            onLogout={logout}
          />
        ),
        headerContent: (
          <OrchestrationSidebarHeader blueprint={eventBlueprint} />
        ),
        navMain: primaryNav,
        navMainTitle: 'Operations',
        navSecondary: stageNav,
        secondaryTitle: 'Lifecycle',
      }}
    >
      <OrchestrationDashboardHeader
        blueprint={eventBlueprint}
        isFetching={isFetching}
      />
      <LifecycleRail activeStatus={activeStage} />
      <main className="mx-auto max-w-[96rem] px-4 py-5 sm:px-6 lg:px-8">
        {isError ? (
          <div className="mb-4 rounded-lg border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger">
            Unable to refresh event data. Showing the planner defaults for now.
          </div>
        ) : null}
        {children({ blueprint: eventBlueprint, isFetching })}
      </main>
    </DashboardShell>
  );
}
