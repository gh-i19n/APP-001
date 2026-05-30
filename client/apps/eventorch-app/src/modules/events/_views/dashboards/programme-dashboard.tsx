'use client';

import { Icon } from '@eventorch/ui/lib/icons/icon';
import { DesignShell } from './shared/design-shell';
import type { EventorchData } from './shared/design-types';
import { streamClass } from './shared/design-utils';

const dayLabels = [
  ['Mon', '26'],
  ['Tue', '27'],
  ['Wed', '28'],
  ['Thu', '29'],
  ['Fri', '30'],
  ['Sat', '31'],
  ['Sun', '01'],
  ['Mon', '02'],
  ['Tue', '03'],
  ['Wed', '04'],
  ['Thu', '05'],
  ['Fri', '06'],
] as const;

function ProgrammeFrame({ data }: { readonly data: EventorchData }) {
  if (data.workstreams.length === 0 || data.programmeTasks.length === 0) {
    return (
      <div className="p-4 rounded-lg bg-eo-card border border-rule">
        <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">No programme lanes available</h3>
        <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0">
          The current server snapshot does not contain enough service timing
          data to render the workstream programme.
        </p>
      </div>
    );
  }

  const toneBgMap: Record<string, string> = {
    ok: 'bg-ok-tint border-transparent',
    warn: 'bg-warn-tint border-transparent',
    risk: 'bg-risk-tint border-transparent',
    accent: 'bg-accent-tint border-transparent',
  };

  return (
    <div className="bg-eo-card border border-rule rounded-lg overflow-x-auto">
      <div className="grid grid-cols-[230px_minmax(760px,1fr)]">
        <div className="bg-paper-2 border-b border-rule text-ink-4 text-[10.5px] font-semibold uppercase tracking-[0.12em]">
          <div className="border-r border-rule p-3 px-4">Workstream</div>
        </div>
        <div className="grid grid-cols-12 border-b border-rule text-ink-4 text-[10.5px] font-semibold uppercase tracking-[0.12em]">
          {dayLabels.map(([day, date], index) => (
            <div
              className={`border-r border-rule last:border-r-0 p-2 px-1.5 text-center ${index === 5 || index === 6 ? 'bg-paper-3/55' : ''}`}
              key={`${day}-${date}`}
            >
              <span>{day}</span>
              <span className="block font-serif text-[15px] font-medium text-ink">{date}</span>
            </div>
          ))}
        </div>
      </div>

      {data.workstreams.map((workstream) => {
        const tasks = data.programmeTasks.filter((task) => task.lane === workstream.id);

        return (
          <div className="grid grid-cols-[230px_minmax(760px,1fr)] border-t border-rule first:border-t-0" key={workstream.id}>
            <div className="border-r border-rule p-[18px] px-4">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
                <span className={`inline-block flex-shrink-0 w-2 h-2 rounded-full ${streamClass(workstream.tone)}`} />
                {workstream.name}
              </div>
              <div className="font-mono text-[11px] text-ink-4 mt-1">
                {workstream.services} services - {workstream.progress}% ready
              </div>
              <div className="h-1 rounded-full overflow-hidden bg-rule mt-2">
                <span className={`block h-full rounded-full bg-ink`} style={{ width: `${workstream.progress}%` }} />
              </div>
            </div>
            <div
              className="relative min-h-[78px]"
              style={{
                backgroundImage: 'linear-gradient(to right, var(--rule) 1px, transparent 1px)',
                backgroundSize: 'calc(100% / 12) 100%',
              }}
            >
              <span className="absolute top-0 bottom-0 w-[1px] bg-accent" style={{ left: '37.5%' }} />
              {tasks.map((task) => (
                <span
                  className={[
                    'absolute flex items-center gap-1.5 h-6 px-2 rounded-md text-[11.5px] overflow-hidden text-ellipsis whitespace-nowrap',
                    task.tone ? toneBgMap[task.tone] || 'bg-paper border border-rule-2 text-ink-2' : 'bg-paper border border-rule-2 text-ink-2',
                  ].join(' ')}
                  style={{
                    left: `${(task.start / 12) * 100}%`,
                    width: `calc(${(task.span / 12) * 100}% - 4px)`,
                    top: task.row === 1 ? '46px' : '14px',
                  }}
                  key={`${workstream.id}-${task.label}`}
                >
                  <span className="flex-shrink-0 w-[5px] h-[5px] rounded-full bg-ink-5" />
                  {task.label}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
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
                  Service activities are arranged into workstream lanes from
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
