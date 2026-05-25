'use client';

import Link from 'next/link';
import type { EventorchData } from './design-types';
import { pillClass, toneClass } from './design-utils';

interface OrchestrationRailProperties {
  readonly data: EventorchData;
  readonly eventId?: string;
}

export function OrchestrationRail({ data, eventId }: OrchestrationRailProperties) {
  const pendingItems = data.missingFields.length + data.risks.filter((risk) => risk.level !== 'low').length;

  return (
    <aside className="sticky top-[106px] max-h-[calc(100dvh-106px)] overflow-y-auto bg-paper border-l border-rule p-7 pb-10">
      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">Readiness</h2>
        <div className="inline-flex items-center gap-3.5 p-3.5 rounded-lg bg-eo-card border border-rule w-full">
          <div
            className="relative grid place-items-center w-14 h-14 rounded-full"
            style={{
              background: `conic-gradient(var(--accent) ${data.readiness.overall}%, var(--rule) 0)`,
            }}
          >
            <span className="absolute inset-[5px] bg-eo-card rounded-full" />
            <span className="relative z-[1] font-serif text-[16px] font-medium text-ink">{data.readiness.overall}</span>
          </div>
          <div>
            <div className="text-[13.5px] font-semibold text-ink">
              Plan is {data.readiness.overall >= 75 ? 'on track' : 'in review'}
            </div>
            <div className="text-ink-4 text-[12px] mt-0.5">{pendingItems} items pending</div>
          </div>
        </div>
        <div className="flex flex-col gap-2 mt-3.5">
          {data.readiness.streams.map((stream) => (
            <div className="grid grid-cols-[minmax(0,1fr)_28px] items-center gap-2 text-[12.5px]" key={stream.name}>
              <div>
                <span>{stream.name}</span>
                <div className="h-1 rounded-full overflow-hidden bg-rule mt-1">
                  <span className={`block h-full rounded-full ${toneClass(stream.tone)}`} style={{ width: `${stream.value}%` }} />
                </div>
              </div>
              <span className="font-mono tabular-nums">{stream.value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">What needs you</h2>
        <div className="p-4 rounded-lg bg-eo-card border border-rule">
          <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">{data.missingFields[0]?.text ?? 'No open planning questions'}</h3>
          <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0 mb-3.5">
            {data.missingFields.length
              ? 'Resolve the highest-priority missing field before moving this plan forward.'
              : 'The current server snapshot has no missing planning fields.'}
          </p>
          <Link
            className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-accent border-accent text-paper hover:bg-accent-2 hover:border-accent-2 transition-[background,border-color,transform] duration-160"
            href={eventId ? `/events/${eventId}/planning` : '/events'}
          >
            Review plan
          </Link>
        </div>
        <div className="grid gap-1.5 mt-2.5">
          {data.missingFields.slice(1, 4).map((item) => (
            <div className="flex items-center gap-2 text-[12.5px] bg-eo-card border border-rule rounded-md p-2.5 px-3" key={item.text}>
              <span className="flex-shrink-0 w-[6px] h-[6px] rounded-full bg-warn" />
              <span>{item.text}</span>
              <span className="text-ink-5 text-[11px] ml-auto">-&gt;</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">Risk Signals</h2>
        <div className="flex flex-col gap-3.5">
          {data.risks.length ? (
            data.risks.slice(0, 4).map((risk) => (
              <div className="flex gap-2.5 text-[12.5px]" key={risk.code}>
                <span className={`flex-shrink-0 w-[6px] h-[6px] mt-[7px] rounded-full ${risk.level === 'crit' ? 'bg-warn' : 'bg-accent'}`} />
                <div>
                  <div>
                    <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">{risk.code}</span>{' '}
                    <span className="text-ink-4">{risk.title}</span>
                  </div>
                  <div className="text-ink-4 text-[12px] mt-0.5">
                    <span className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${pillClass(risk.level === 'crit' ? 'risk' : 'warn')}`}>
                      {risk.level.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-ink-4 text-[12px]">No risks in the current server snapshot.</p>
          )}
        </div>
      </section>
    </aside>
  );
}
