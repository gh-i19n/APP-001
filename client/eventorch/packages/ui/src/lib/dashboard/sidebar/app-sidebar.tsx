'use client';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  useSidebar,
} from '@eventorch/ui/components/sidebar';
import { useActiveNavigation } from '@eventorch/ui/hooks/use-active-navigation';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { AnyIconName } from '@eventorch/ui/lib/icons/types';
import { cn } from '@eventorch/ui/lib/utils';
import * as React from 'react';
import { Logo } from '../../logo';
import { NavMain, NavProjects } from '../components';

export type DashboardUser = {
  readonly name: string;
  readonly email: string;
  readonly avatar?: string;
};

export type DashboardTeam = {
  readonly name: string;
  readonly logo?: React.ReactNode;
  readonly plan?: string;
};

export type DashboardNavItem = {
  readonly name: string;
  readonly url: string;
  readonly icon?: AnyIconName;
  readonly isActive?: boolean;
  readonly subItems?: readonly {
    readonly name: string;
    readonly url: string;
    readonly isActive?: boolean;
  }[];
};

export type DashboardProject = DashboardNavItem;

export interface AppSidebarProperties
  extends React.ComponentProps<typeof Sidebar> {
  readonly user?: DashboardUser;
  readonly teams?: readonly DashboardTeam[];
  readonly navMain?: readonly DashboardNavItem[];
  readonly navSecondary?: readonly DashboardProject[];
  readonly navMainTitle?: string;
  readonly secondaryTitle?: string;
  readonly headerContent?: React.ReactNode;
  readonly footerContent?: React.ReactNode;
}

const defaultData: {
  readonly user: DashboardUser;
  readonly teams: readonly DashboardTeam[];
  readonly navMain: readonly DashboardNavItem[];
  readonly projects: readonly DashboardProject[];
} = {
  user: {
    name: 'Admin',
    email: 'admin@example.com',
    avatar: '',
  },
  teams: [
    {
      name: 'Eventorch',
      plan: 'Operations',
    },
  ],
  navMain: [
    {
      name: 'Dashboard',
      url: '#',
      icon: 'LayoutDashboard',
      isActive: true,
    },
  ],
  projects: [],
};

export function AppSidebar({
  user,
  teams,
  navMain,
  navSecondary,
  navMainTitle,
  secondaryTitle,
  headerContent,
  footerContent,
  children,
  variant = 'sidebar',
  collapsible = 'offcanvas',
  ...properties
}: AppSidebarProperties) {
  const { state } = useSidebar();

  const resolved = {
    user: user ?? defaultData.user,
    teams: teams ?? defaultData.teams,
    navMain: navMain ?? defaultData.navMain,
    projects: navSecondary ?? defaultData.projects,
  };

  const activeNavItems = useActiveNavigation(resolved.navMain);
  const projectNavItems = useActiveNavigation(resolved.projects);
  const primaryTeam = resolved.teams[0];

  return (
    <Sidebar collapsible={collapsible} variant={variant} {...properties}>
      <SidebarHeader className="mt-2 flex items-center py-2">
        {headerContent ?? (
          <div
            aria-label={primaryTeam ? primaryTeam.name : 'Dashboard'}
            className={cn('flex h-10 w-full items-center justify-center')}
            role="banner"
          >
            {primaryTeam?.logo ? (
              <span className="shrink-0">{primaryTeam.logo}</span>
            ) : (
              <Logo
                className="shrink-0"
                height={32}
                logo="/images/logo.png"
                width={32}
              />
            )}
            {state !== 'collapsed' && primaryTeam ? (
              <div className="ml-3 min-w-0 truncate">
                <p className="truncate text-sm font-semibold text-sidebar-foreground">
                  {primaryTeam.name}
                </p>
                {primaryTeam.plan ? (
                  <p className="truncate text-[11px] text-sidebar-foreground/60">
                    {primaryTeam.plan}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </SidebarHeader>

      <SidebarContent className={cn('px-3')}>
        {children}
        {navMainTitle ? (
          <NavMain items={activeNavItems} title={navMainTitle} />
        ) : null}
        {secondaryTitle ? (
          <NavProjects projects={projectNavItems} title={secondaryTitle} />
        ) : null}
      </SidebarContent>
      <SidebarFooter className="px-3">
        {footerContent ?? (
          <div className="flex items-center gap-2 rounded-md border border-sidebar-foreground/10 p-3 text-xs text-sidebar-foreground/70">
            <Icon name="Profile" size={16} />
            <div className="min-w-0">
              <p className="truncate font-medium text-sidebar-foreground">
                {resolved.user.name}
              </p>
              <p className="truncate text-sidebar-foreground/60">
                {resolved.user.email}
              </p>
            </div>
          </div>
        )}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
