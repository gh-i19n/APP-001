'use client';

import type { EventorchData, EventorchSectionId } from './design-types';
import { pillClass, streamClass, toneClass } from './design-utils';

function MiniCalendar() {
  const today = new Date();
  const month = today.toLocaleString('en-US', { month: 'short' });
  const day = today.getDate();
  const dayName = today.toLocaleString('en-US', { weekday: 'long' });

  return (
    <div className="bg-eo-card border border-rule rounded-lg overflow-hidden shadow-sh-1">
      <div className="bg-accent text-paper text-center py-2.5">
        <div className="text-[11px] uppercase tracking-[0.14em] font-semibold">{month}</div>
        <div className="font-serif text-[36px] font-medium leading-none mt-1">{day}</div>
      </div>
      <div className="py-2 text-center">
        <div className="text-[11px] text-ink-4 font-medium">{dayName}</div>
      </div>
    </div>
  );
}

interface OrchestrationRailProperties {
  readonly active: EventorchSectionId;
  readonly data: EventorchData;
  readonly selectedWorkstreamId?: string | null;
}

export function OrchestrationRail({ active, data, selectedWorkstreamId }: OrchestrationRailProperties) {
  const dodItems = data.definitionOfDone.items;
  const completedItems = dodItems.filter((item) => item.complete).length;
  const totalItems = dodItems.length;
  const incomplete = dodItems.filter((item) => !item.complete);
  const planningProgress = data.readiness.overall;

  const selectedWorkstream = selectedWorkstreamId
    ? data.workstreams.find((w) => w.id === selectedWorkstreamId) ?? null
    : null;
  const workstreamServices = selectedWorkstream
    ? data.services
        .filter((s) => selectedWorkstream.serviceIds.includes(s.id))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  return (
    <aside className="sticky top-[106px] max-h-[calc(100dvh-106px)] overflow-y-auto bg-paper border-l border-rule p-7 pb-10">
      {active !== 'plan' ? (
      <section className="mb-7">
        <MiniCalendar />
        <div className="mt-2 text-center text-[11px] text-ink-4 font-mono tabular-nums bg-eo-card border border-rule rounded-lg py-1.5">
          {data.event.daysToGo !== null
            ? `${data.event.daysToGo} days to go`
            : data.event.dates?.split(' - ')[0] ?? 'Dates pending'}
        </div>
      </section>
      ) : null}

      {active === 'plan' && selectedWorkstream ? (
      <section className="mb-7">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase">
              Workstream services
            </h2>
            <p className="text-ink text-[13px] font-medium mt-1">
              {selectedWorkstream.name}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {workstreamServices.length ? (
            workstreamServices.map((svc) => (
              <div
                className="flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5"
                key={svc.id}
              >
                <span
                  className={`flex-shrink-0 w-[6px] h-[6px] mt-[6px] rounded-full ${
                    svc.tone === 'ok' ? 'bg-ok' : svc.tone === 'warn' ? 'bg-warn' : 'bg-risk'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-medium text-ink truncate">{svc.name}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-ink-4 font-mono">{svc.code}</span>
                    <span className="text-[11px] text-ink-5">{svc.category?.replaceAll('_', ' ').toLowerCase()}</span>
                  </div>
                  {svc.owner && svc.owner !== 'Unassigned' ? (
                    <div className="text-[11px] text-ink-4 mt-1">
                      {svc.ownerInitials ? (
                        <span className="inline-flex items-center gap-1">
                          <span className="grid place-items-center w-[18px] h-[18px] rounded-full bg-accent-tint text-accent-ink text-[10px] font-semibold">
                            {svc.ownerInitials}
                          </span>
                          {svc.owner}
                        </span>
                      ) : (
                        svc.owner
                      )}
                    </div>
                  ) : null}
                  {svc.risksCount > 0 ? (
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="text-[10.5px] text-risk font-medium">
                        {svc.risksCount} risk{svc.risksCount > 1 ? 's' : ''}
                      </span>
                    </div>
                  ) : null}
                </div>
                <span className="text-ink-4 text-[12px] font-mono tabular-nums shrink-0 pt-0.5">
                  {svc.readiness}%
                </span>
              </div>
            ))
          ) : (
            <p className="text-ink-4 text-[12px] px-1">
              No services mapped to this workstream.
            </p>
          )}
        </div>
      </section>
      ) : null}

      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">Readiness</h2>
        <div className="inline-flex items-center gap-3.5 p-3.5 rounded-lg bg-eo-card border border-rule w-full">
          <div
            className="relative grid place-items-center w-14 h-14 rounded-full"
            style={{
              background: `conic-gradient(var(--accent) ${planningProgress}%, var(--rule) 0)`,
            }}
          >
            <span className="absolute inset-[5px] bg-eo-card rounded-full" />
            <span className="relative z-[1] font-serif text-[16px] font-medium text-ink">{planningProgress}</span>
          </div>
          <div>
            <div className="text-[13.5px] font-semibold text-ink">
              {data.definitionOfDone.canApprove ? 'Ready to approve' : 'Planning in progress'}
            </div>
            <div className="text-ink-4 text-[12px] mt-0.5">{planningProgress}% scoped &middot; {completedItems}/{totalItems} checks passed</div>
          </div>
        </div>
      </section>

      {active !== 'plan' ? (
      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">Workstreams</h2>
        <div className="flex flex-col gap-2.5">
          {data.workstreams.length ? (
            data.workstreams.map((ws) => (
              <div className="text-[12px]" key={ws.id}>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`inline-block flex-shrink-0 w-[3px] h-4 rounded-full ${streamClass(ws.tone)}`} />
                  <span className="font-medium text-ink flex-1 truncate">{ws.name}</span>
                  <span className="font-mono tabular-nums text-ink-4">{ws.progress}%</span>
                </div>
                <div className="h-1 rounded-full overflow-hidden bg-rule">
                  <span className={`block h-full rounded-full ${toneClass(ws.status)}`} style={{ width: `${ws.progress}%` }} />
                </div>
              </div>
            ))
          ) : (
            <p className="text-ink-4 text-[12px]">No workstreams in the current snapshot.</p>
          )}
        </div>
      </section>
      ) : null}

      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">What needs you</h2>
        {incomplete.length ? (
          <div className="grid gap-1.5">
            {incomplete.map((item) => (
              <div
                className="text-[12.5px] bg-eo-card border border-rule rounded-md p-2.5 px-3"
                key={item.code}
              >
                <div className="flex items-center gap-2">
                  <span className="flex-shrink-0 w-[6px] h-[6px] rounded-full bg-warn" />
                  <span className="font-medium text-ink flex-1 leading-snug">{item.label}</span>
                </div>
                <p className="text-[11.5px] text-ink-4 leading-snug mt-1 ml-[14px] m-0">{item.detail}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-eo-card border border-rule">
            <p className="text-ink-4 text-[13px] m-0">Every planning checklist item is complete.</p>
          </div>
        )}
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
