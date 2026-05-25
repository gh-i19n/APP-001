'use client';

import { Icon } from '@eventorch/ui/lib/icons/icon';
import Link from 'next/link';
import { DesignShell } from './design-shell';
import type { EventorchData } from './design-types';
import { pillClass, streamClass, toneClass } from './design-utils';

function Section({
  children,
  num,
  title,
}: {
  readonly children: React.ReactNode;
  readonly num: string;
  readonly title: string;
}) {
  return (
    <section className="mt-[52px] first:mt-0">
      <div className="grid grid-cols-[56px_minmax(0,1fr)] gap-[18px] mb-[18px] items-baseline">
        <span className="font-mono text-[11px] tracking-[0.12em] text-accent pt-2">{num}</span>
        <h2 className="font-serif text-[28px] font-medium tracking-[-0.01em] text-ink m-0">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function EventMeta({ data }: { readonly data: EventorchData }) {
  const meta = [
    { label: 'Venue', value: data.event.venue ?? 'Not captured', sub: 'Server snapshot' },
    { label: 'Dates', value: data.event.dates ?? 'Not captured', sub: 'Server snapshot' },
    {
      label: 'Delegates',
      value: data.event.attendees === null ? 'Not captured' : String(data.event.attendees),
      sub: 'Audience',
    },
    { label: 'Budget', value: data.event.budgetLabel ?? 'Not captured', sub: 'Planning budget' },
  ];

  return (
    <div className="grid grid-cols-4 gap-6 py-5 border-t border-b border-rule mb-10">
      {meta.map((item) => (
        <div key={item.label}>
          <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">{item.label}</div>
          <div className="font-serif text-[18px] text-ink">{item.value}</div>
          <div className="text-ink-4 text-[12px] mt-0.5">{item.sub}</div>
        </div>
      ))}
    </div>
  );
}

function Objectives({ data }: { readonly data: EventorchData }) {
  if (data.objectives.length === 0) {
    return <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">No objectives are present in the server snapshot.</p>;
  }

  return (
    <ol className="grid border-t border-b border-rule m-0 p-0">
      {data.objectives.map((objective, index) => (
        <li className="grid grid-cols-[54px_minmax(0,1fr)_minmax(150px,0.34fr)] gap-[18px] items-start py-4 border-t border-rule first:border-t-0" key={`${objective.text}-${index}`}>
          <span className="font-mono text-[11px] tracking-[0.08em] text-ink-5">0{index + 1}</span>
          <span className="text-[15px] leading-[1.5] text-ink-2">{objective.text}</span>
          <span className="font-serif text-[15px] text-accent text-right">{objective.metric ?? 'Snapshot'}</span>
        </li>
      ))}
    </ol>
  );
}

function Workstreams({ data }: { readonly data: EventorchData }) {
  if (data.workstreams.length === 0) {
    return <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">No workstreams are present in the server snapshot.</p>;
  }

  return (
    <div className="bg-eo-card border border-rule rounded-lg py-1 px-[18px]">
      {data.workstreams.map((workstream) => (
        <div className="grid grid-cols-[8px_minmax(190px,0.44fr)_minmax(120px,1fr)_42px] gap-3.5 items-center py-3.5 border-t border-rule first:border-t-0" key={workstream.id}>
          <span className={`inline-block flex-shrink-0 w-[4px] h-6 rounded-full ${streamClass(workstream.tone)}`} />
          <div>
            <div className="text-[13.5px] font-semibold text-ink">{workstream.name}</div>
            <div className="font-mono text-[11px] text-ink-4">{workstream.services} services</div>
          </div>
          <div className="h-1 rounded-full overflow-hidden bg-rule">
            <span className={`block h-full rounded-full ${toneClass(workstream.status)}`} style={{ width: `${workstream.progress}%` }} />
          </div>
          <div className="font-mono tabular-nums">{workstream.progress}%</div>
        </div>
      ))}
    </div>
  );
}

function ServicesAndRisks({ data }: { readonly data: EventorchData }) {
  return (
    <div className="grid grid-cols-2 gap-[18px]">
      <div className="bg-paper border border-rule rounded-lg p-5">
        <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">Missing information</div>
        <div className="grid gap-2.5">
          {data.missingFields.length ? (
            data.missingFields.slice(0, 5).map((field) => (
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 items-center text-[13px] bg-eo-card border border-rule rounded-md p-3 px-3.5" key={field.text}>
                <span>{field.text}</span>
                <span className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${pillClass('warn')}`}>Needs input</span>
                <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">{field.serviceCode}</span>
              </div>
            ))
          ) : (
            <p className="text-ink-4 text-[12px]">No missing fields are present in the server snapshot.</p>
          )}
        </div>
      </div>
      <div className="bg-paper border border-rule rounded-lg p-5">
        <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">Top risks</div>
        <div className="grid gap-2.5">
          {data.risks.length ? (
            data.risks.slice(0, 5).map((risk) => (
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 items-center text-[13px] bg-eo-card border border-rule rounded-md p-3 px-3.5" key={risk.code}>
                <span>
                  <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">{risk.code}</span> {risk.title}
                </span>
                <span className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${pillClass(risk.level === 'crit' ? 'risk' : 'warn')}`}>
                  {risk.level.toUpperCase()}
                </span>
                <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">{risk.serviceCode}</span>
              </div>
            ))
          ) : (
            <p className="text-ink-4 text-[12px]">No risks are present in the server snapshot.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function EventorchPlanDashboard() {
  return (
    <DesignShell active="plan">
      {(data) => (
        <article className="max-w-[820px] mx-auto px-10 pb-24 pt-14 animate-[eo-fade-in_180ms_ease-out]">
          <div className="inline-flex items-center gap-2.5 mb-4 w-full">
            <span className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">Plan - live server snapshot</span>
            <span className="flex-1 h-[1px] bg-rule" />
            <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">{data.event.code}</span>
          </div>
          <h1 className="font-serif text-[52px] font-normal tracking-[-0.02em] leading-[1.05] text-ink mb-3 text-balance m-0">
            {data.event.name} <em className="text-accent italic">{data.event.classification}</em>
          </h1>
          <p className="font-serif text-[19px] leading-[1.55] text-ink-3 mb-8 max-w-[640px] text-pretty">
            {data.services.length} services, {data.workstreams.length} workstreams,{' '}
            {data.risks.length} risks, and {data.missingFields.length} open planning
            fields are currently represented in the server planning snapshot.
          </p>

          <EventMeta data={data} />

          <Section num="01" title="Strategic objectives">
            <Objectives data={data} />
          </Section>

          <Section num="02" title="Workstreams">
            <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">
              Workstream readiness is calculated from the services currently
              present in the server planning snapshot.
            </p>
            <Workstreams data={data} />
          </Section>

          <Section num="03" title="Readiness">
            <ServicesAndRisks data={data} />
          </Section>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-6 items-center p-7 rounded-xl bg-inverse-surface text-inverse-ink mt-14">
            <div>
              <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">Final review</div>
              <p className="text-inverse-ink font-serif text-[24px] italic tracking-[-0.01em] leading-[1.3] m-0 mt-2">
                The plan can move forward when the server definition of done is complete.
              </p>
              <div className="text-inverse-muted text-[13px] mt-2">
                Review open fields, service scope, dependency reasons, and risk mitigations.
              </div>
            </div>
            <Link className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-accent border-accent text-paper hover:bg-accent-2 hover:border-accent-2 transition-[background,border-color,transform] duration-160" href="/events">
              <Icon name="Check" size={14} />
              Review events
            </Link>
          </div>
        </article>
      )}
    </DesignShell>
  );
}
