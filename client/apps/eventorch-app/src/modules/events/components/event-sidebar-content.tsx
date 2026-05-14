'use client';

import { Button } from '@eventorch/ui/components/button';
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
import { useChangeEventStatusMutation } from '../hooks/use-planner-event';
import type { EventBlueprint, EventStatus } from '../types/orchestration';

interface EventSidebarContentProperties {
  readonly activeStage: EventStatus;
  readonly blueprint: EventBlueprint;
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
  { href: '/dependencies', icon: 'Diagram', label: 'Dependencies' },
  { href: '/graph', icon: 'Diagram', label: 'Service graph' },
  { href: '/budget', icon: 'FileSpreadsheet', label: 'Budget' },
  { href: '/deliverables', icon: 'CheckCircle2', label: 'Deliverables' },
  { href: '/risks', icon: 'AlertTriangle', label: 'Risks' },
  { href: '/review', icon: 'Search', label: 'Blueprint review' },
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
        {
          href: `/events/${eventId}/planning/risks`,
          icon: 'AlertTriangle',
          label: 'Risks',
        },
        {
          href: `/events/${eventId}/planning/deliverables`,
          icon: 'CheckCircle2',
          label: 'Deliverables',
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

interface BlueprintLockButtonProperties {
  readonly blueprint: EventBlueprint;
  readonly isCollapsed: boolean;
}

function BlueprintLockButton({
  blueprint,
  isCollapsed,
}: BlueprintLockButtonProperties) {
  const changeStatus = useChangeEventStatusMutation();
  const handleLock = () =>
    changeStatus.mutate({
      eventId: blueprint.id,
      newStatus: 'COORDINATION',
      reason: 'Planner locked the blueprint.',
    });

  if (isCollapsed) {
    return (
      <SidebarMenu>
        <SidebarMenuItem className="flex items-center justify-center">
          <SidebarMenuButton
            className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            disabled={changeStatus.isPending}
            onClick={handleLock}
            tooltip={changeStatus.isPending ? 'Locking…' : 'Lock blueprint'}
          >
            <Icon name="CheckCircle2" />
            <span>Lock blueprint</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  return (
    <Button
      className="w-full justify-center text-xs"
      disabled={changeStatus.isPending}
      onClick={handleLock}
      size="sm"
      variant="primary"
    >
      <Icon name="CheckCircle2" size={14} />
      {changeStatus.isPending ? 'Locking…' : 'Lock Blueprint'}
    </Button>
  );
}

export function EventSidebarContent({
  activeStage,
  blueprint,
  eventId,
}: EventSidebarContentProperties) {
  const { state } = useSidebar();
  const isCollapsed = state === 'collapsed';
  const stageNavigation = getStageLinks(activeStage, eventId);
  const canLockBlueprint =
    activeStage === 'PLANNING' && blueprint.status === 'PLANNING';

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

      {canLockBlueprint ? (
        <div
          className={cn(
            !isCollapsed && 'mt-2 border-t border-sidebar-border px-2 pt-3'
          )}
        >
          <BlueprintLockButton
            blueprint={blueprint}
            isCollapsed={isCollapsed}
          />
        </div>
      ) : isCollapsed ? null : (
        <div className="mt-2 border-t border-sidebar-border px-2 pt-3">
          <p className="px-1 text-center text-xs text-sidebar-foreground/60">
            Stage: {stageLabels[activeStage]}
          </p>
        </div>
      )}
    </div>
  );
}