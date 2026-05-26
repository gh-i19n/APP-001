'use client';

import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useState } from 'react';
import { DynamicIssueResolver } from '../../components/dynamic-issue-resolver';
import { useOpenPlanningIssues } from '../../hooks/use-planning-issues';
import type { PlanningIssue } from '../../hooks/use-planning-issues';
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
  readonly eventId?: string;
}

export function OrchestrationRail({ active, data, eventId }: OrchestrationRailProperties) {
  const dodItems = data.definitionOfDone.items;
  const completedItems = dodItems.filter((item) => item.complete).length;
  const totalItems = dodItems.length;
  const dodScore = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
  const incomplete = dodItems.filter((item) => !item.complete);
  const { data: openIssues } = useOpenPlanningIssues(eventId);
  const [resolvingIssue, setResolvingIssue] = useState<PlanningIssue | null>(null);
  const issues = openIssues ?? [];
  const topIssue = issues[0] ?? null;
  const remainingIssues = issues.slice(1, 5);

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

      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">Readiness</h2>
        <div className="inline-flex items-center gap-3.5 p-3.5 rounded-lg bg-eo-card border border-rule w-full">
          <div
            className="relative grid place-items-center w-14 h-14 rounded-full"
            style={{
              background: `conic-gradient(var(--accent) ${dodScore}%, var(--rule) 0)`,
            }}
          >
            <span className="absolute inset-[5px] bg-eo-card rounded-full" />
            <span className="relative z-[1] font-serif text-[16px] font-medium text-ink">{dodScore}</span>
          </div>
          <div>
            <div className="text-[13.5px] font-semibold text-ink">
              {data.definitionOfDone.canApprove ? 'Ready to approve' : 'Definition of done'}
            </div>
            <div className="text-ink-4 text-[12px] mt-0.5">{completedItems}/{totalItems} done &middot; {incomplete.length} remaining</div>
          </div>
        </div>
        <div className="flex flex-col gap-2 mt-3.5">
          {incomplete.slice(0, 4).map((item) => (
            <div className="text-[12px] text-ink-4 flex items-start gap-2" key={item.code}>
              <span className="flex-shrink-0 w-[6px] h-[6px] rounded-full bg-warn mt-[5px]" />
              <span>{item.label}</span>
            </div>
          ))}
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
        {topIssue ? (
          <>
            <div className="p-4 rounded-lg bg-eo-card border border-rule">
              <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">{topIssue.question}</h3>
              {topIssue.reason ? (
                <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0 mb-3.5">{topIssue.reason}</p>
              ) : null}
              <button
                className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-accent border-accent text-paper hover:bg-accent-2 hover:border-accent-2 transition-[background,border-color,transform] duration-160"
                onClick={() => setResolvingIssue(topIssue)}
                type="button"
              >
                Resolve issue
              </button>
            </div>
            <div className="grid gap-1.5 mt-2.5">
              {remainingIssues.map((issue) => (
                <div
                  className="group flex flex-col gap-0 text-[12.5px] bg-eo-card border border-rule rounded-md p-2.5 px-3 transition-all duration-300 ease-in-out hover:pb-3 hover:shadow-sm cursor-pointer overflow-hidden"
                  key={issue.id}
                  onClick={() => setResolvingIssue(issue)}
                >
                  <div className="flex items-center gap-2 min-w-0 transition-opacity duration-300">
                    <span className="flex-shrink-0 w-[6px] h-[6px] rounded-full bg-warn" />
                    <span className="flex-1 leading-snug">{issue.question}</span>
                    <span className="text-ink-5 shrink-0 group-hover:hidden"><Icon name="ChevronRight" size={12} /></span>
                  </div>
                  <div className="grid grid-rows-[0fr] group-hover:grid-rows-[1fr] transition-all duration-300 ease-in-out">
                    <div className="overflow-hidden flex items-center justify-between gap-2 pt-0 group-hover:pt-1.5 border-t-0 group-hover:border-t border-rule transition-all duration-300">
                      <span className="text-[11.5px] text-ink-4 leading-snug truncate">
                        {issue.severity} priority — {issue.expectedAnswerType.replaceAll('_', ' ').toLowerCase()}
                      </span>
                      <span className="inline-flex items-center justify-center gap-1.5 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-accent border-accent text-paper hover:bg-accent-2 transition-[background,border-color] duration-160 shrink-0">
                        Resolve
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="p-4 rounded-lg bg-eo-card border border-rule">
            <p className="text-ink-4 text-[13px] m-0">No open planning issues.</p>
          </div>
        )}
      </section>
      {resolvingIssue ? (
        <DynamicIssueResolver
          eventId={eventId}
          issue={resolvingIssue}
          open
          onOpenChange={(open) => { if (!open) setResolvingIssue(null); }}
        />
      ) : null}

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
