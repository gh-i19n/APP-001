'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ResolutionEngine, type OpenItem } from '../../planning/open-items-panel';
import { AddServiceForm } from '../../planning/add-service-form';
import type { WorkstreamOption } from '../../planning/service-edit-form';
import {
  useCreateServiceRequirementMutation,
  usePlanningIssues,
  usePlanningDashboardSnapshotByEvent,
  useResolveMissingFieldMutation,
  useResolvePlanningIssueMutation,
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
  const createService = useCreateServiceRequirementMutation(planId, eventId);

  const [addTarget, setAddTarget] = useState<string | null>(null);

  const workstreams = snapshotQuery.data?.workstreams ?? [];
  const workstreamOptions: WorkstreamOption[] = workstreams.map((workstream) => ({
    id: workstream.code ?? workstream.id,
    label: workstream.name,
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
      {addTarget !== null ? (
        <div className="bg-eo-card border border-rule rounded-lg px-4 py-3">
          <h4 className="text-xs font-semibold text-ink m-0 mb-3">Add service</h4>
          <AddServiceForm
            workstreams={workstreamOptions}
            defaultWorkstreamId={addTarget}
            saving={createService.isPending}
            onCancel={() => setAddTarget(null)}
            onSubmit={(values) =>
              createService.mutate(
                {
                  serviceName: values.serviceName,
                  workstreamId: values.workstreamId,
                  priority: values.priority,
                  category: values.category,
                  timing: values.timing,
                  description: values.description,
                  ownerRole: values.ownerRole,
                },
                { onSuccess: () => setAddTarget(null) },
              )
            }
          />
        </div>
      ) : null}
      <ResolutionEngine
        items={openItems}
        saving={
          resolveField.isPending ||
          resolveIssue.isPending ||
          createService.isPending
        }
        onResolveField={(input) => resolveField.mutateAsync(input)}
        onResolveIssue={(input) =>
          resolveIssue.mutateAsync({
            issueId: input.issueId,
            answer: buildPlanningIssueAnswer(input.answer),
          })
        }
        onAddService={(input) => setAddTarget(input.workstreamId)}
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
