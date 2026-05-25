'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSession } from '@/lib/session';
import { useLogout } from '../../../auth/hooks/use-logout';
import { useEventorchDesignData } from './use-design-dashboard-data';
import { OrchestrationRail } from './orchestration-rail';
import type { EventorchData, EventorchSectionId } from './design-types';

const sections: ReadonlyArray<{
  readonly id: EventorchSectionId;
  readonly num: string;
  readonly label: string;
}> = [
  { id: 'plan', num: '01', label: 'Plan' },
  { id: 'brief', num: '02', label: 'Brief' },
  { id: 'services', num: '03', label: 'Services' },
  { id: 'programme', num: '04', label: 'Programme' },
  { id: 'deps', num: '05', label: 'Dependencies' },
  { id: 'risks', num: '06', label: 'Risks' },
];

function sectionHref(id: EventorchSectionId, eventId?: string) {
  if (id === 'brief') return '/';
  if (!eventId) {
    if (id === 'services') return '/events/services';
    if (id === 'programme') return '/events/coordination';
    if (id === 'deps') return '/events/dependencies';
    if (id === 'risks') return '/events/execution';
    return '/events';
  }

  if (id === 'services') return `/events/${eventId}/planning/services`;
  if (id === 'programme') return `/events/${eventId}/coordination`;
  if (id === 'deps') return `/events/${eventId}/dependencies`;
  if (id === 'risks') return `/events/${eventId}/execution`;
  return `/events/${eventId}/planning`;
}

interface DesignShellProperties {
  readonly active: EventorchSectionId;
  readonly children: (data: EventorchData) => ReactNode;
  readonly useRail?: boolean;
}

export function DesignShell({
  active,
  children,
  useRail = true,
}: DesignShellProperties) {
  const { data: designData, eventId, isEmpty, isError, isFetching } = useEventorchDesignData();
  const { data: session } = useSession();
  const logout = useLogout();
  const activeSection = sections.find((section) => section.id === active) ?? sections[0];
  const eventName = designData?.event.name ?? 'Select an event';
  const eventCode = designData?.event.code ?? 'NO-EVENT';
  const eventClient = designData?.event.client ?? 'Eventorch';
  const owner = session?.user?.employee?.fullName ?? designData?.event.owner ?? 'Planner';
  const userEmail = session?.user?.employee?.email;
  const initials = owner
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('');

  return (
    <>
      <header className="sticky top-0 z-50 grid grid-cols-[220px_1fr_auto] items-center h-[64px] px-6 border-b border-rule bg-paper/90 backdrop-blur-sm">
        <Link className="inline-flex items-center gap-2.5" href="/events">
          <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
            e
          </span>
          <span className="font-serif text-[19px] italic font-medium tracking-[-0.015em] text-ink">
            Event<span className="text-accent not-italic font-normal">orch</span>
          </span>
        </Link>
        <nav aria-label="Sections" className="flex items-stretch h-full justify-center">
          {sections.map((section) => (
            <Link
              className={
                section.id === active
                  ? 'inline-flex items-center gap-2 h-full px-4 text-[12.5px] font-medium text-ink border-b-2 border-accent bg-transparent'
                  : 'inline-flex items-center gap-2 h-full px-4 text-[12.5px] font-medium text-ink-4 border-b-2 border-transparent bg-transparent hover:text-ink'
              }
              href={sectionHref(section.id, eventId)}
              key={section.id}
            >
              <span className="font-mono text-[10px] tracking-[0.05em] text-ink-5">{section.num}</span>
              <span>{section.label}</span>
              <span className="w-[5px] h-[5px] rounded-full bg-accent opacity-0" />
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">
          <Link className="inline-flex items-center gap-2.5 h-[34px] px-3 pr-2.5 rounded-[5px] bg-eo-card border border-rule" href="/events">
            <span className="grid place-items-center w-[18px] h-[18px] rounded-[4px] bg-accent-tint border border-rule text-accent-ink font-mono text-[9px] font-semibold">
              {eventClient.slice(0, 2).toUpperCase()}
            </span>
            <span>
              <span className="block text-[12.5px] font-medium text-ink leading-[1.1] whitespace-nowrap">{eventClient}</span>
              <span className="block text-[10.5px] text-ink-4 leading-[1.1] mt-0.5 whitespace-nowrap">{eventName}</span>
            </span>
            <Icon name="ChevronRight" size={12} />
          </Link>
          <button aria-label="Search" className="grid place-items-center w-8 h-8 rounded-[5px] bg-eo-card border border-rule text-ink-3 hover:bg-paper-2 hover:text-ink transition-[background,color] duration-160" type="button">
            <Icon name="Search" size={14} />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="User menu"
                className="grid place-items-center w-7 h-7 rounded-full bg-accent-tint border border-rule text-accent-ink text-[10.5px] font-semibold cursor-pointer hover:bg-accent-ink/10 transition-[background] duration-160"
                title={owner}
                type="button"
              >
                {initials}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-ink">{owner}</span>
                  {userEmail ? (
                    <span className="text-[11.5px] text-ink-4 font-normal">{userEmail}</span>
                  ) : null}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => logout()} className="text-risk cursor-pointer">
                <Icon name="LogoutCurve" size={15} />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <div className="sticky top-[64px] z-[49] flex items-center gap-3 h-[42px] px-6 bg-paper border-b border-rule text-ink-4 text-[12px] overflow-hidden whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap bg-accent-tint border-transparent text-accent-ink">
          <span className="w-[6px] h-[6px] rounded-full bg-current" />
          Planning Phase
        </span>
        <div className="flex items-center gap-4 min-w-0 overflow-hidden">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
            <span className="text-ink-5 font-sans text-[9.5px] uppercase tracking-[0.08em]">Code</span>
            <span>{eventCode}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
            <span className="text-ink-5 font-sans text-[9.5px] uppercase tracking-[0.08em]">Section</span>
            <span>
              {activeSection.num} - {activeSection.label}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
            <span className="text-ink-5 font-sans text-[9.5px] uppercase tracking-[0.08em]">Status</span>
            <span>
              {isFetching
                ? 'Refreshing'
                : isError
                  ? 'Snapshot unavailable'
                  : isEmpty
                    ? 'No event selected'
                    : 'Live snapshot'}
            </span>
          </span>
        </div>
        {designData && designData.event.daysToGo !== null ? (
          <div className="inline-flex items-baseline gap-1.5 ml-auto px-2.5 py-1 rounded-[5px] bg-eo-card border border-rule" title="Days to event">
            <span className="font-serif text-[16px] font-medium text-ink font-mono tabular-nums">{designData.event.daysToGo}</span>
            <span className="text-ink-4 text-[10px] uppercase tracking-[0.12em]">days to go</span>
          </div>
        ) : null}
      </div>
      <div className={`grid bg-paper ${useRail ? 'grid-cols-[minmax(0,1fr)_340px]' : 'grid-cols-[minmax(0,1fr)]'}`}>
        <main className="min-w-0 overflow-hidden">
          {designData ? (
            children(designData)
          ) : (
            <section className="px-10 pb-14 pt-6">
              <div className="p-4 rounded-lg bg-eo-card border border-rule">
                <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">
                  {isFetching ? 'Loading event snapshot' : 'No planning snapshot available'}
                </h3>
                <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0 mb-3.5">
                  {isFetching
                    ? 'Fetching the server planning snapshot for this event.'
                    : 'Open an event with a generated planning snapshot to view this workspace.'}
                </p>
                <Link className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-ink border-ink text-paper hover:bg-ink-2 hover:border-ink-2 transition-[background,border-color,transform] duration-160" href="/events">
                  Open events
                </Link>
              </div>
            </section>
          )}
        </main>
        {useRail && designData ? <OrchestrationRail data={designData} eventId={eventId} /> : null}
      </div>
    </>
  );
}
