'use client';

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@eventorch/ui/components/sidebar';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { AnyIconName } from '@eventorch/ui/lib/icons/types';
import { cn } from '@eventorch/ui/lib/utils';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { EventStatus } from '../types/orchestration';

interface EventSidebarContentProperties {
  readonly activeStage: EventStatus;
  readonly eventId: string;
}

type SidebarLink = {
  readonly href: string;
  readonly icon: AnyIconName;
  readonly label: string;
  readonly exact?: boolean;
};

function useIsActive(href: string, exact: boolean | undefined): boolean {
  const pathname = usePathname();
  const currentPath = pathname.replace(/\/$/, '') || '/';
  const targetPath = href.replace(/\/$/, '') || '/';

  return exact
    ? currentPath === targetPath
    : currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}

function StageNavLink({ exact, href, icon, label }: SidebarLink) {
  const isActive = useIsActive(href, exact);

  return (
    <SidebarMenuItem className={`flex justify-center`}>
      <SidebarMenuButton
        asChild
        className={cn(
          'border-l-2 border-transparent transition-colors',
          'group-data-[collapsible=icon]:border-l-0',
          'data-[active=true]:border-accent data-[active=true]:bg-transparent',
          'data-[active=true]:font-semibold data-[active=true]:text-accent',
          'data-[active=true]:hover:bg-sidebar-accent/40',
          // 'text-muted-foreground'
        )}
        isActive={isActive}
        tooltip={label}
      >
        <Link aria-current={isActive ? 'page' : undefined} href={href}>
          <Icon name={icon} variant={isActive ? 'Bulk' : 'Linear'} />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

const planningLinks: readonly SidebarLink[] = [
  { exact: true, href: '', icon: 'DocumentText', label: 'Planning overview' },
  { href: '/services', icon: 'Element3', label: 'Services' },
  { href: '/graph', icon: 'Diagram', label: 'Service graph' },
];

const stageLabels: Record<EventStatus, string> = {
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
  COORDINATION: 'Coordination',
  EXECUTION: 'Execution',
  PLANNING: 'Planning',
};

function getStageLinks(
  stage: EventStatus,
  eventId: string
): { readonly title: string; readonly links: readonly SidebarLink[] } {
  if (stage === 'COORDINATION') {
    return {
      title: 'Coordination',
      links: [
        {
          exact: true,
          href: `/events/${eventId}/coordination`,
          icon: 'Profile2User',
          label: 'Coordination overview',
        },
        { href: '/events/providers', icon: 'People', label: 'Providers' },
        { href: '/events/dependencies', icon: 'Diagram', label: 'Dependencies' },
        {
          href: '/events/services',
          icon: 'FolderOpen',
          label: 'Service library',
        },
      ],
    };
  }

  if (stage === 'EXECUTION') {
    return {
      title: 'Execution',
      links: [
        {
          exact: true,
          href: `/events/${eventId}/execution`,
          icon: 'Element3',
          label: 'Execution overview',
        },
        {
          href: `/events/${eventId}/coordination`,
          icon: 'Profile2User',
          label: 'Provider readiness',
        },
      ],
    };
  }

  return {
    title: 'Planning',
    links: planningLinks.map((link) => ({
      ...link,
      href: `/events/${eventId}/planning${link.href}`,
    })),
  };
}

export function EventSidebarContent({
  activeStage,
  eventId,
}: EventSidebarContentProperties) {
  const { state } = useSidebar();
  const isCollapsed = state === 'collapsed';
  const stageNavigation = getStageLinks(activeStage, eventId);

  return (
    <div
      className={cn(
        'mt-3',
        !isCollapsed && 'border-t border-sidebar-border pt-3'
      )}
    >
      <SidebarGroup className="px-0">
        <SidebarGroupLabel>{stageNavigation.title}</SidebarGroupLabel>
        <SidebarMenu>
          {stageNavigation.links.map((item) => (
            <StageNavLink
              exact={item.exact}
              href={item.href}
              icon={item.icon}
              key={item.href}
              label={item.label}
            />
          ))}
        </SidebarMenu>
      </SidebarGroup>

      {isCollapsed ? null : (
        <div className="mt-2 border-t border-sidebar-border px-2 pt-3">
          <p className="px-1 text-center text-xs text-sidebar-foreground/60">
            Stage: {stageLabels[activeStage]}
          </p>
        </div>
      )}
    </div>
  );
}
