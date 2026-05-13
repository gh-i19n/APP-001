'use client';

import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { AnyIconName } from '@eventorch/ui/lib/icons/types';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useChangeEventStatusMutation } from '../hooks/use-planner-event';
import type { EventBlueprint, EventStatus } from '../types/orchestration';

interface EventSidebarContentProperties {
  readonly activeStage: EventStatus;
  readonly blueprint: EventBlueprint;
  readonly eventId: string;
}

interface NavLinkProperties {
  readonly href: string;
  readonly label: string;
  readonly icon: AnyIconName;
  readonly exact?: boolean;
}

function NavLink({ exact = false, href, icon, label }: NavLinkProperties) {
  const pathname = usePathname();
  const currentPath = pathname.replace(/\/$/, '') || '/';
  const targetPath = href.replace(/\/$/, '') || '/';
  const isActive = exact
    ? currentPath === targetPath
    : currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);

  return (
    <Link
      aria-current={isActive ? 'page' : undefined}
      className={`flex items-center gap-2.5 rounded-md border-l-2 px-2 py-1.5 text-xs transition-colors ${
        isActive
          ? 'text-accent font-semibold'
          : 'border-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
      }`}
      href={href}
    >
      <Icon
        className="size-4 shrink-0"
        name={icon}
        size={16}
        variant={isActive ? 'Bulk' : 'Linear'}
      />
      <span className="truncate">{label}</span>
    </Link>
  );
}

type SidebarLink = {
  readonly href: string;
  readonly icon: AnyIconName;
  readonly label: string;
  readonly exact?: boolean;
};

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

export function EventSidebarContent({
  activeStage,
  blueprint,
  eventId,
}: EventSidebarContentProperties) {
  const changeStatus = useChangeEventStatusMutation();
  const stageNavigation = getStageLinks(activeStage, eventId);

  return (
    <div className="mt-3 space-y-3 border-t border-sidebar-border pt-3">
      <div className="my-5 space-y-0.5">
        <p className="px-1 text-[0.65rem] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
          {stageNavigation.title}
        </p>
        <nav className="space-y-0.5">
          {stageNavigation.links.map((item) => (
            <NavLink
              href={item.href}
              exact={item.exact}
              icon={item.icon}
              key={item.href}
              label={item.label}
            />
          ))}
        </nav>
      </div>

      <div className="border-t border-sidebar-border pt-2.5">
        {activeStage === 'PLANNING' && blueprint.status === 'PLANNING' ? (
          <Button
            className="w-full justify-center text-xs"
            disabled={changeStatus.isPending}
            onClick={() =>
              changeStatus.mutate({
                eventId: blueprint.id,
                newStatus: 'COORDINATION',
                reason: 'Planner locked the blueprint.',
              })
            }
            size="sm"
            variant="primary"
          >
            <Icon name="CheckCircle2" size={14} />
            {changeStatus.isPending ? 'Locking…' : 'Lock Blueprint'}
          </Button>
        ) : (
          <p className="px-1 text-center text-xs text-sidebar-foreground/60">
            Stage: {stageLabels[activeStage]}
          </p>
        )}
      </div>
    </div>
  );
}
