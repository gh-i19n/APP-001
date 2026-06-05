'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { EventorchData, EventorchSectionId } from './design-types';
import { streamClass, toneClass } from './design-utils';
import { WorkstreamServicesModal } from './workstream-services-modal';
import { CreateServiceModal } from './create-service-modal';
import {
  useAddCatalogServiceMutation,
  useRemoveCatalogServiceMutation,
  useWorkstreamCatalog,
} from '../../../hooks/use-corporate-plan';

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

function dodItemHref(code: string, eventId: string): string {
  switch (code) {
    case 'PLAN_GENERATED': return `/events/${eventId}/planning`;
    case 'BIG_IDEA_APPROVED': return `/events/${eventId}/planning`;
    case 'CRITICAL_SERVICES_SCOPED':
    case 'SERVICES_DEFINED':
    case 'WORKSTREAMS_SERVICED': return `/events/${eventId}/planning/services`;
    case 'OPEN_ITEMS_RESOLVED': return `/events/${eventId}/planning`;
    case 'DEPENDENCY_GRAPH_VALID':
    case 'DEPENDENCY_REASONS_COMPLETE': return `/events/${eventId}/dependencies`;
    case 'SEVERE_RISKS_MITIGATED': return `/events/${eventId}/planning/graph`;
    case 'PLANNING_PROGRESS_THRESHOLD': return `/events/${eventId}/planning/services`;
    case 'PLANNER_APPROVED': return `/events/${eventId}/planning`;
    default: return `/events/${eventId}/planning`;
  }
}

interface OrchestrationRailProperties {
  readonly active: EventorchSectionId;
  readonly data: EventorchData;
  readonly selectedWorkstreamId?: string | null;
}

export function OrchestrationRail({ active, data, selectedWorkstreamId }: OrchestrationRailProperties) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : '';
  const [servicesModalOpen, setServicesModalOpen] = useState(false);
  const [createServiceModalOpen, setCreateServiceModalOpen] = useState(false);

  const dodItems = data.definitionOfDone.items;
  const completedItems = dodItems.filter((item) => item.complete).length;
  const totalItems = dodItems.length;
  const incomplete = dodItems.filter((item) => !item.complete);
  const planningProgress = data.readiness.overall;

  // Parse unscoped critical service names from the DoD item detail string
  const criticalDodItem = dodItems.find((i) => i.code === 'CRITICAL_SERVICES_SCOPED');
  const unscopedNames: string[] = [];
  if (criticalDodItem && !criticalDodItem.complete) {
    const match = criticalDodItem.detail.match(/still unscoped:\s*(.+)\.$/);
    if (match?.[1]) {
      unscopedNames.push(...match[1].split(',').map((s) => s.trim()).filter(Boolean));
    }
  }

  const selectedWorkstream = selectedWorkstreamId
    ? data.workstreams.find((w) => w.id === selectedWorkstreamId) ?? null
    : null;

  const catalogQuery = useWorkstreamCatalog(
    servicesModalOpen ? data.planId : undefined,
    servicesModalOpen ? (selectedWorkstream?.id ?? undefined) : undefined,
  );
  const addCatalogService = useAddCatalogServiceMutation(data.planId, selectedWorkstream?.id, eventId);
  const removeCatalogService = useRemoveCatalogServiceMutation(data.planId, selectedWorkstream?.id, eventId);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);

  function handleToggleService(serviceSlug: string, currentlyActive: boolean) {
    setTogglingSlug(serviceSlug);
    const mutation = currentlyActive ? removeCatalogService : addCatalogService;
    mutation.mutate(serviceSlug, { onSettled: () => setTogglingSlug(null) });
  }
  const workstreamServices = selectedWorkstream
    ? data.services
        .filter((s) => selectedWorkstream.serviceIds.includes(s.id))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  return (
    <aside className="sticky top-[106px] max-h-[calc(100dvh-106px)] overflow-y-auto bg-paper border-l border-rule p-7 pb-10">

      {/* ── Plan readiness + checklist — always at top ── */}
      <section className="mb-7">
        {/* Summary card: dial + title + unscoped services */}
        <div className="grid grid-cols-[auto_1fr] gap-3.5 p-3.5 bg-eo-card border border-rule rounded-lg mb-3">
          <div
            className="relative grid place-items-center w-12 h-12 rounded-full flex-shrink-0 self-start"
            style={{ background: `conic-gradient(var(--accent) ${planningProgress}%, var(--rule) 0)` }}
          >
            <span className="absolute inset-[4px] bg-eo-card rounded-full" />
            <span className="relative z-[1] font-serif text-[13px] font-medium text-ink">{planningProgress}</span>
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-ink">
              {data.definitionOfDone.canApprove ? 'Ready to approve' : 'Planning in progress'}
            </div>
            <div className="text-ink-4 text-[11.5px] mt-0.5">
              {planningProgress}% scoped · {completedItems}/{totalItems} checks passed
            </div>
            {unscopedNames.length > 0 ? (
              <div className="mt-2">
                <div className="text-[10px] font-semibold text-warn uppercase tracking-[0.1em] mb-1.5">
                  {unscopedNames.length} critical service{unscopedNames.length > 1 ? 's' : ''} unscoped
                </div>
                <div className="flex flex-wrap gap-1">
                  {unscopedNames.map((name) => (
                    <Link
                      key={name}
                      href={`/events/${eventId}/planning/services`}
                      className="inline-flex items-center px-1.5 py-0.5 rounded bg-warn/8 border border-warn/20 text-[10.5px] text-warn hover:bg-warn/15 transition-colors no-underline leading-snug"
                    >
                      {name}
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Actionable incomplete checklist items */}
        {data.definitionOfDone.canApprove ? (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-ok-tint border border-ok/20 text-ok text-[12px] font-medium">
            <span className="flex-shrink-0 w-[6px] h-[6px] rounded-full bg-ok" />
            All checks passed
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {incomplete.map((item) => (
              <Link
                key={item.code}
                href={dodItemHref(item.code, eventId)}
                className="group flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 hover:border-warn/40 hover:bg-warn-tint/20 transition-colors no-underline"
              >
                <span className="flex-shrink-0 w-[6px] h-[6px] mt-[5px] rounded-full bg-warn" />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium text-ink leading-snug group-hover:text-warn transition-colors">{item.label}</div>
                  {item.detail ? (
                    <p className="text-[11px] text-ink-4 leading-snug mt-0.5 m-0 line-clamp-2">{item.detail}</p>
                  ) : null}
                </div>
                <svg className="flex-shrink-0 w-3 h-3 mt-[3px] text-ink-5 group-hover:text-warn transition-colors" viewBox="0 0 12 12" fill="none">
                  <path d="M2.5 6h7M6.5 3l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Link>
            ))}
            {completedItems > 0 ? (
              <div className="mt-0.5 px-1">
                <span className="text-[11px] text-ink-5">
                  {completedItems} check{completedItems !== 1 ? 's' : ''} passed
                </span>
              </div>
            ) : null}
          </div>
        )}
      </section>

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
          {!workstreamServices.length ? (
            <p className="text-ink-4 text-[12px] px-1">
              No services mapped to this workstream.
            </p>
          ) : (
            workstreamServices.map((svc) => (
              <Link
                className="flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 hover:border-accent/40 hover:bg-accent-tint/30 transition-colors no-underline"
                href={`/events/${eventId}/planning/services?service=${svc.id}`}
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
              </Link>
            ))
          )}
          <button
            type="button"
            onClick={() => setServicesModalOpen(true)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-dashed border-accent/40 text-accent text-[12px] font-medium hover:bg-accent-tint/40 transition-colors mt-1"
          >
            <Icon name="Plus" size={12} />
            {workstreamServices.length ? 'Add more services' : 'Add services'}
          </button>
        </div>
      </section>
      ) : null}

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

      {/* ── Risk signals — link to graph highlighting the related service node ── */}
      {data.risks.length > 0 ? (
      <section className="mb-7">
        <h2 className="text-ink-4 text-[11px] font-medium tracking-[0.14em] uppercase mb-3.5">Risk signals</h2>
        <div className="flex flex-col gap-1.5">
          {data.risks.slice(0, 5).map((risk) => (
            <Link
              key={risk.code}
              href={`/events/${eventId}/planning/graph${risk.serviceCode ? `?node=${encodeURIComponent(risk.serviceCode)}` : ''}`}
              className="group flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 hover:border-risk/30 hover:bg-risk-tint/20 transition-colors no-underline"
            >
              <span className={`flex-shrink-0 w-[6px] h-[6px] mt-[5px] rounded-full ${risk.level === 'crit' || risk.level === 'high' ? 'bg-warn' : 'bg-accent'}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-ink-3 leading-snug m-0 line-clamp-2">{risk.note || risk.title}</p>
                {risk.serviceCode ? (
                  <span className="text-[10.5px] font-mono text-ink-5 mt-0.5 block">{risk.serviceCode}</span>
                ) : null}
              </div>
              <svg className="flex-shrink-0 w-3 h-3 mt-[3px] text-ink-5 group-hover:text-risk transition-colors" viewBox="0 0 12 12" fill="none">
                <path d="M2.5 6h7M6.5 3l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </Link>
          ))}
        </div>
      </section>
      ) : null}

      <WorkstreamServicesModal
        open={servicesModalOpen}
        onOpenChange={setServicesModalOpen}
        workstreamName={selectedWorkstream?.name ?? ''}
        services={catalogQuery.data?.services ?? []}
        isLoading={catalogQuery.isLoading}
        togglingSlug={togglingSlug}
        onToggle={handleToggleService}
        onCreateService={() => setCreateServiceModalOpen(true)}
      />
      <CreateServiceModal
        open={createServiceModalOpen}
        onOpenChange={setCreateServiceModalOpen}
        planId={data.planId}
        eventId={eventId}
        defaultWorkstreamId={selectedWorkstream?.id ?? null}
        workstreams={data.workstreams.map((ws) => ({ id: ws.id, label: ws.name }))}
      />

    </aside>
  );
}
