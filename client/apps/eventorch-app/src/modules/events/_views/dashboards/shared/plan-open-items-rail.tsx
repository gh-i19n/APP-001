'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ResolutionEngine, type OpenItem } from '../../planning/open-items-panel';
import type { WorkstreamOption } from '../../planning/service-edit-form';
import { WorkstreamServicesModal } from './workstream-services-modal';
import { CreateServiceModal } from './create-service-modal';
import {
  useAddCatalogServiceMutation,
  useEscalateMissingFieldMutation,
  useEscalatePlanningIssueMutation,
  usePlanningIssues,
  usePlanningDashboardSnapshotByEvent,
  useRemoveCatalogServiceMutation,
  useResolveMissingFieldMutation,
  useResolvePlanningIssueMutation,
  useWorkstreamCatalog,
} from '../../../hooks/use-corporate-plan';
import { buildPlanningIssueAnswer, isApprovedPlanStatus } from '../plan-dashboard-helpers';
import { BigIdeaSidebarCard } from '../../planning/big-idea-section';
import type { EventorchData } from './design-types';

const ISSUE_SEVERITIES: ReadonlySet<OpenItem['severity']> = new Set([
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
]);

function toIssueSeverity(severity: string): OpenItem['severity'] {
  const upper = severity.toUpperCase() as OpenItem['severity'];
  return ISSUE_SEVERITIES.has(upper) ? upper : 'MEDIUM';
}

function MiniCalendar() {
  const today = new Date();
  const month = today.toLocaleString('en-US', { month: 'short' });
  const day = today.getDate();
  const dayName = today.toLocaleString('en-US', { weekday: 'long' });

  return (
    <div className="bg-eo-card border border-rule rounded-lg overflow-hidden shadow-sh-1">
      <div className="bg-accent text-paper text-center py-2.5">
        <div className="text-xs uppercase tracking-[0.14em] font-semibold">{month}</div>
        <div className="font-serif text-[34px] font-medium leading-none mt-1">{day}</div>
      </div>
      <div className="py-2 text-center">
        <div className="text-xs text-ink-4 font-medium">{dayName}</div>
      </div>
    </div>
  );
}

function OpenItemsContent() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const approved = isApprovedPlanStatus(snapshotQuery.data?.overview.status ?? '');

  const issuesQuery = usePlanningIssues(eventId);
  const resolveField = useResolveMissingFieldMutation(planId, eventId);
  const resolveIssue = useResolvePlanningIssueMutation(eventId);
  const escalateIssue = useEscalatePlanningIssueMutation(eventId);
  const escalateMissingField = useEscalateMissingFieldMutation(planId, eventId);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultWorkstream, setCreateDefaultWorkstream] = useState<string | null>(null);
  const [catalogTarget, setCatalogTarget] = useState<{ readonly slug: string; readonly name: string } | null>(null);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);

  const catalogQuery = useWorkstreamCatalog(
    catalogTarget ? planId : undefined,
    catalogTarget?.slug ?? undefined,
  );
  const addCatalogService = useAddCatalogServiceMutation(planId, catalogTarget?.slug, eventId);
  const removeCatalogService = useRemoveCatalogServiceMutation(planId, catalogTarget?.slug, eventId);

  function handleToggleService(serviceSlug: string, currentlyActive: boolean) {
    setTogglingSlug(serviceSlug);
    const mutation = currentlyActive ? removeCatalogService : addCatalogService;
    mutation.mutate(serviceSlug, { onSettled: () => setTogglingSlug(null) });
  }

  const workstreams = snapshotQuery.data?.workstreams ?? [];
  const workstreamOptions: WorkstreamOption[] = workstreams.map((ws) => ({
    id: ws.code ?? ws.id,
    label: ws.name,
  }));

  if (approved) {
    return (
      <div className="bg-eo-card border border-rule rounded-lg px-4 py-5 text-center">
        <p className="text-ink-4 text-xs m-0">
          Plan approved — open items are locked.
        </p>
      </div>
    );
  }

  const openItems: OpenItem[] = [
    ...(snapshotQuery.data?.missingFields ?? []).map((field): OpenItem => ({
      kind: 'missing-field',
      id: field.id,
      label: field.question ?? field.fieldPath,
      severity: field.severity,
      status: field.status,
      source: 'SYSTEM_RULE',
      readinessWeight: field.severity === 'CRITICAL' ? 10 : field.severity === 'HIGH' ? 7 : 4,
      answerJson: field.resolvedValue
        ? JSON.stringify({ value: field.resolvedValue })
        : null,
      fieldPath: field.fieldPath,
    })),
    ...(issuesQuery.data ?? []).map((issue): OpenItem => ({
      kind: 'issue',
      id: issue.id,
      label: issue.question,
      reason: issue.reason,
      severity: toIssueSeverity(issue.severity),
      status: issue.status,
      source: issue.source,
      readinessWeight: issue.readinessWeight,
      answerJson: issue.answerJson,
      resolvedAt: issue.resolvedAt,
      answerSchemaJson: issue.answerSchemaJson,
    })),
    ...workstreams
      .filter((workstream) => workstream.serviceIds.length === 0)
      .map((workstream): OpenItem => ({
        kind: 'empty-workstream',
        id: `ws-${workstream.id}`,
        label: `Workstream "${workstream.name}" has no scoped services`,
        severity: 'LOW',
        status: 'OPEN',
        source: 'SYSTEM_RULE',
        readinessWeight: 3,
        workstreamId: workstream.code ?? workstream.id,
      })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <ResolutionEngine
        items={openItems}
        clientContactsJson={snapshotQuery.data?.overview.clientContactsJson}
        saving={resolveField.isPending || resolveIssue.isPending}
        onResolveField={(input) => resolveField.mutateAsync(input)}
        onResolveIssue={(input) =>
          resolveIssue.mutateAsync({
            issueId: input.issueId,
            answer: buildPlanningIssueAnswer(input.answer),
          })
        }
        onAddService={(input) => {
          const ws = workstreams.find((w) => (w.code ?? w.id) === input.workstreamId);
          setCatalogTarget({ slug: input.workstreamId, name: ws?.name ?? 'Add services' });
        }}
        onEscalateIssue={(input) =>
          input.kind === 'missing-field'
            ? escalateMissingField.mutateAsync({
                fieldId: input.issueId,
                clientEmail: input.clientEmail,
                clientName: input.clientName,
                answerSchemaJson: input.answerSchemaJson,
              })
            : escalateIssue.mutateAsync({
                issueId: input.issueId,
                clientEmail: input.clientEmail,
                clientName: input.clientName,
              })
        }
      />
      <WorkstreamServicesModal
        open={catalogTarget !== null}
        onOpenChange={(open) => { if (!open) setCatalogTarget(null); }}
        workstreamName={catalogTarget?.name ?? ''}
        services={catalogQuery.data?.services ?? []}
        isLoading={catalogQuery.isLoading}
        togglingSlug={togglingSlug}
        onToggle={handleToggleService}
        onCreateService={() => {
          setCreateDefaultWorkstream(catalogTarget?.slug ?? null);
          setCatalogTarget(null);
          setCreateModalOpen(true);
        }}
      />
      <CreateServiceModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        planId={planId}
        eventId={eventId}
        defaultWorkstreamId={createDefaultWorkstream}
        workstreams={workstreamOptions}
      />
    </div>
  );
}

export function PlanOpenItemsRail({ data }: { readonly data: EventorchData }) {
  return (
    <aside className="sticky top-[106px] max-h-[calc(100dvh-106px)] overflow-y-auto hide-scrollbar bg-paper border-r border-rule p-7 pb-10">
      <section className="mb-5">
        <MiniCalendar />
        <div className="mt-2 text-center text-xs text-ink-4 font-mono tabular-nums bg-eo-card border border-rule rounded-lg py-1.5">
          {data.event.daysToGo !== null
            ? `${data.event.daysToGo} days to go`
            : data.event.dates?.split(' - ')[0] ?? 'Dates pending'}
        </div>
      </section>

      <section className="mb-5">
        <BigIdeaSidebarCard />
      </section>

      <section>
        <h2 className="text-ink-4 text-xs font-medium tracking-[0.14em] uppercase mb-3.5">
          Open items
        </h2>
        <OpenItemsContent />
      </section>
    </aside>
  );
}
