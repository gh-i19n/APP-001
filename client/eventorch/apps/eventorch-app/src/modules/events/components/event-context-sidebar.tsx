'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FallbackValue } from './fallback-value';
import type { EventBlueprint, EventStatus } from '../types/orchestration';

interface EventContextSidebarProperties {
  readonly blueprint: EventBlueprint;
  readonly eventId: string;
  readonly isLocking: boolean;
  readonly reviewAllPassed: boolean;
  readonly onLock: () => void;
}

interface NavLinkProperties {
  readonly href: string;
  readonly label: string;
  readonly icon: string;
  readonly badge?: number | string;
}

function NavLink({ badge, href, icon, label }: NavLinkProperties) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
        isActive
          ? 'bg-sidebar-primary text-sidebar-primary-foreground'
          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
      }`}
      href={href}
    >
      <Icon className="shrink-0" name={icon as 'Diagram'} size={16} />
      <span className="truncate">{label}</span>
      {badge !== undefined ? (
        <Badge className="ml-auto shrink-0 px-1.5 py-0 text-[0.65rem]" variant="outline">
          {badge}
        </Badge>
      ) : null}
    </Link>
  );
}

const stageLabels: Record<EventStatus, string> = {
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
  COORDINATION: 'Coordination',
  EXECUTION: 'Execution',
  PLANNING: 'Planning',
};

const planningNavItems: readonly Omit<NavLinkProperties, 'href'>[] = [
  { icon: 'DocumentText', label: 'Planning overview' },
  { icon: 'Element3', label: 'Services' },
  { icon: 'Diagram', label: 'Dependencies' },
  { icon: 'Diagram', label: 'Service graph' },
  { icon: 'FileSpreadsheet', label: 'Budget' },
  { icon: 'CheckCircle2', label: 'Deliverables' },
  { icon: 'AlertTriangle', label: 'Risks' },
  { icon: 'Search', label: 'Blueprint review' },
];

export function EventContextSidebar({
  blueprint,
  eventId,
  isLocking,
  reviewAllPassed,
  onLock,
}: EventContextSidebarProperties) {
  const base = `/events/${eventId}/planning`;
  const fallbackFields = new Set(blueprint.fallbackFields);

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      {/* Event header */}
      <div className="border-b border-sidebar-border px-3 py-4">
        <h2 className="truncate text-sm font-semibold text-sidebar-foreground">
          {blueprint.name}
        </h2>
        <p className="mt-1 text-xs text-sidebar-foreground/50">
          <FallbackValue isFallback={fallbackFields.has('dateRange')}>
            {blueprint.dateRange}
          </FallbackValue>
          {blueprint.totalServices > 0 ? ` · ${blueprint.totalServices} services` : null}
        </p>
      </div>

      {/* Lifecycle stage rail */}
      <div className="flex items-center gap-1 border-b border-sidebar-border px-3 py-2.5">
        {(['PLANNING', 'COORDINATION', 'EXECUTION'] as const).map((stage, index) => {
          const isCurrent = blueprint.status === stage;
          const isDone =
            (stage === 'PLANNING' && blueprint.status !== 'PLANNING') ||
            (stage === 'COORDINATION' &&
              (blueprint.status === 'EXECUTION' || blueprint.status === 'COMPLETED'));
          return (
            <div
              className={`flex flex-1 items-center justify-center rounded px-1.5 py-1 text-center text-[0.65rem] font-semibold transition-colors ${
                isCurrent
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                  : isDone
                    ? 'bg-success-50 text-success'
                    : 'text-sidebar-foreground/40'
              }`}
              key={stage}
            >
              {stageLabels[stage].charAt(0)}{index + 1}
            </div>
          );
        })}
      </div>

      {/* Planning navigation */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
        {planningNavItems.map((item) => {
          const cleanPath =
            item.label === 'Planning overview'
              ? base
              : item.label === 'Service graph'
                ? `${base}/graph`
                : `${base}/${item.label.toLowerCase().replace(/ /g, '-')}`;
          return (
            <NavLink
              href={cleanPath}
              icon={item.icon}
              key={item.label}
              label={item.label}
            />
          );
        })}
      </nav>

      {/* Lock Blueprint CTA */}
      <div className="border-t border-sidebar-border p-3">
        {blueprint.status === 'PLANNING' ? (
          <Button
            className="w-full justify-center"
            disabled={!reviewAllPassed || isLocking}
            onClick={onLock}
            variant="primary"
          >
            <Icon name="CheckCircle2" size={16} />
            {isLocking ? 'Locking…' : 'Lock Blueprint'}
          </Button>
        ) : (
          <p className="text-center text-xs text-sidebar-foreground/50">
            Stage: {stageLabels[blueprint.status]}
          </p>
        )}
        {blueprint.status === 'PLANNING' && !reviewAllPassed ? (
          <p className="mt-1.5 text-center text-[0.65rem] text-warning">
            Complete review to unlock
          </p>
        ) : null}
      </div>
    </aside>
  );
}
