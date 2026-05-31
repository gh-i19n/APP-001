'use client';

import { Gantt } from '@eventorch/ui/lib/gantt';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { DesignShell } from './shared/design-shell';
import type { EventorchData } from './shared/design-types';

function ProgrammeFrame({ data }: { readonly data: EventorchData }) {
  const schedule = data.schedule;
  const emptyTitle =
    !schedule && data.event.dates === null
      ? "Event dates not set"
      : !schedule
        ? "Planning snapshot unavailable"
        : schedule.lanes.length === 0
          ? "No services to schedule yet"
          : "No programme lanes available";
  const emptyBody =
    !schedule && data.event.dates === null
      ? "Set the event start and end dates to position services on the calendar."
      : !schedule
        ? "The planning snapshot could not be loaded. The plan may not be generated yet."
        : schedule.lanes.length === 0
          ? "Generate or add services to this plan before viewing the timeline."
          : "The current server snapshot does not contain enough service timing data to render the workstream programme.";

  return (
    <Gantt
      range={schedule?.range ?? { start: new Date(), end: new Date() }}
      lanes={schedule?.lanes ?? []}
      items={schedule?.items ?? []}
      nowMarker={schedule?.nowMarker}
      granularity="day"
      emptyState={
        <>
          <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">
            {emptyTitle}
          </h3>
          <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0">
            {emptyBody}
          </p>
        </>
      }
    />
  );
}

function Milestones({ data }: { readonly data: EventorchData }) {
  const services = data.services.slice(0, 4);

  if (!services.length) return null;

  return (
    <div className="bg-eo-card border border-rule rounded-lg mt-6 p-5 px-6">
      <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">Service milestones</div>
      <div className="grid grid-cols-4 gap-[18px]">
        {services.map((service, index) => (
          <div key={service.id}>
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-[10px] h-[10px] rotate-45 flex-shrink-0"
                style={{
                  backgroundColor:
                    service.tone === 'ok' ? 'var(--ok)' :
                    service.tone === 'warn' ? 'var(--warn)' :
                    service.tone === 'risk' ? 'var(--risk)' :
                    service.tone === 'accent' ? 'var(--accent)' :
                    'var(--info)',
                }}
              />
              <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">M-{String(index + 1).padStart(2, '0')}</span>
            </div>
            <div className="font-serif text-[18px] text-ink">{service.code}</div>
            <div className="text-ink-4 text-[12px] mt-0.5">{service.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EventorchProgrammeDashboard() {
  return (
    <DesignShell active="programme">
      {(data) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="px-10 pb-6 pt-8 border-b border-rule">
            <div className="flex justify-between items-end gap-4">
              <div>
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">04 - Workstream timeline</div>
                <h1 className="font-serif text-[32px] font-normal tracking-[-0.015em] text-ink mb-1.5 m-0">Programme</h1>
                <p className="text-ink-4 text-[13.5px] max-w-[680px]">
                  Service activities are arranged into schedule-engine workstream lanes from
                  the current server planning snapshot.
                </p>
              </div>
              <div className="flex gap-2">
                <button className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color,transform] duration-160" type="button">
                  <Icon name="Calendar" size={12} />
                  Days
                </button>
              </div>
            </div>
          </div>
          <div className="px-10 pb-14 pt-6">
            <ProgrammeFrame data={data} />
            <Milestones data={data} />
          </div>
        </div>
      )}
    </DesignShell>
  );
}
