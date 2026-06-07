'use client';

import { getApiErrorMessage } from '@/lib/tools/api-error-message';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ResolutionEngine, type OpenItem } from '../../planning/open-items-panel';
import type { ResolvableOpenItem } from '../../planning/resolution-engine-types';
import type { WorkstreamOption } from '../../planning/service-edit-form';
import { ConvertOpenItemToConstraintModal } from '../../planning/convert-open-item-to-constraint-modal';
import { ConvertOpenItemToRiskModal } from '../../planning/convert-open-item-to-risk-modal';
import { ConvertOpenItemToServiceModal } from '../../planning/convert-open-item-to-service-modal';
import { WorkstreamServicesModal } from './workstream-services-modal';
import { CreateServiceModal } from './create-service-modal';
import {
  useAddCatalogServiceMutation,
  useAssignMissingFieldMutation,
  useAssignPlanningIssueMutation,
  useConvertOpenItemToConstraintMutation,
  useConvertOpenItemToRiskMutation,
  useConvertOpenItemToServiceMutation,
  useEscalateMissingFieldMutation,
  useEscalatePlanningIssueMutation,
  usePlanningIssues,
  useOpenItemServiceConversions,
  usePlanningDashboardSnapshotByEvent,
  useRemoveCatalogServiceMutation,
  useResolveMissingFieldMutation,
  useResolvePlanningIssueMutation,
  useWorkstreamCatalog,
} from '../../../hooks/use-corporate-plan';
import { useOrganizationMembers } from '../../../hooks/use-planner-event';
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
        <div className="text-xs font-semibold uppercase tracking-widest">{month}</div>
        <div className="mt-1 font-serif text-4xl font-medium leading-none">{day}</div>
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
  const assignIssue = useAssignPlanningIssueMutation(eventId);
  const assignMissingField = useAssignMissingFieldMutation(planId, eventId);
  const convertOpenItem = useConvertOpenItemToServiceMutation(planId, eventId);
  const convertToConstraint = useConvertOpenItemToConstraintMutation(planId, eventId);
  const convertToRisk = useConvertOpenItemToRiskMutation(planId, eventId);
  const conversionsQuery = useOpenItemServiceConversions(planId);
  const membersQuery = useOrganizationMembers();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultWorkstream, setCreateDefaultWorkstream] = useState<string | null>(null);
  const [catalogTarget, setCatalogTarget] = useState<{ readonly slug: string; readonly name: string } | null>(null);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);
  const [conversionItem, setConversionItem] = useState<ResolvableOpenItem | null>(null);
  const [constraintItem, setConstraintItem] = useState<ResolvableOpenItem | null>(null);
  const [riskItem, setRiskItem] = useState<ResolvableOpenItem | null>(null);

  const catalogQuery = useWorkstreamCatalog(
    catalogTarget ? planId : undefined,
    catalogTarget?.slug ?? undefined,
  );
  const addCatalogService = useAddCatalogServiceMutation(planId, catalogTarget?.slug, eventId);
  const removeCatalogService = useRemoveCatalogServiceMutation(planId, catalogTarget?.slug, eventId);
  const conversionError = convertOpenItem.error
    ? getApiErrorMessage(
        convertOpenItem.error,
        'This requirement could not be added. Check the selected service and requirement text, then try again.',
      )
    : null;
  const constraintError = convertToConstraint.error
    ? getApiErrorMessage(
        convertToConstraint.error,
        'This constraint could not be added. Check the selected service and description, then try again.',
      )
    : null;
  const riskError = convertToRisk.error
    ? getApiErrorMessage(
        convertToRisk.error,
        'This risk could not be added. Check the description and try again.',
      )
    : null;
  const conversionsBySource = new Map(
    (conversionsQuery.data ?? []).map((conversion) => [
      `${conversion.sourceType}:${conversion.sourceId}`,
      conversion,
    ]),
  );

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
      ...(() => {
        const conversion = conversionsBySource.get(`MISSING_FIELD:${field.id}`);
        const isConstraint = conversion?.targetType === 'CONSTRAINT';
        const isRisk = conversion?.targetType === 'RISK';
        return {
          convertedServiceRequirementId: conversion?.serviceRequirementId ?? null,
          convertedServiceName: isConstraint || isRisk ? null : (conversion?.serviceName ?? null),
          convertedTargetType: conversion?.targetType ?? null,
          convertedConstraintServiceName: isConstraint ? (conversion?.serviceName ?? null) : null,
          convertedRiskId: isRisk ? (conversion?.riskItemId ?? null) : null,
          convertedRiskDescription: isRisk ? (conversion?.riskDescription ?? null) : null,
        };
      })(),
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
      assignedTo: field.assignedTo,
    })),
    ...(issuesQuery.data ?? []).map((issue): OpenItem => ({
      ...(() => {
        const conversion = conversionsBySource.get(`PLANNING_ISSUE:${issue.id}`);
        const isConstraint = conversion?.targetType === 'CONSTRAINT';
        const isRisk = conversion?.targetType === 'RISK';
        return {
          convertedServiceRequirementId: conversion?.serviceRequirementId ?? null,
          convertedServiceName: isConstraint || isRisk ? null : (conversion?.serviceName ?? null),
          convertedTargetType: conversion?.targetType ?? null,
          convertedConstraintServiceName: isConstraint ? (conversion?.serviceName ?? null) : null,
          convertedRiskId: isRisk ? (conversion?.riskItemId ?? null) : null,
          convertedRiskDescription: isRisk ? (conversion?.riskDescription ?? null) : null,
        };
      })(),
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
      assignedTo: issue.assignedTo,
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
        internalAssignees={membersQuery.data ?? []}
        saving={
          resolveField.isPending ||
          resolveIssue.isPending ||
          assignIssue.isPending ||
          assignMissingField.isPending ||
          convertOpenItem.isPending ||
          convertToConstraint.isPending ||
          convertToRisk.isPending
        }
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
        onAssignIssue={(input) =>
          input.kind === 'missing-field'
            ? assignMissingField.mutateAsync({
                fieldId: input.issueId,
                assigneeId: input.assigneeId,
              })
            : assignIssue.mutateAsync({
                issueId: input.issueId,
                assigneeId: input.assigneeId,
              })
        }
        onConvertToService={setConversionItem}
        onConvertToConstraint={setConstraintItem}
        onConvertToRisk={setRiskItem}
      />
      <ConvertOpenItemToServiceModal
        item={conversionItem}
        open={conversionItem !== null}
        workstreams={workstreams}
        services={snapshotQuery.data?.serviceGraph.nodes ?? []}
        saving={convertOpenItem.isPending}
        error={conversionError}
        onOpenChange={(open) => {
          if (!open) {
            convertOpenItem.reset();
            setConversionItem(null);
          }
        }}
        onSubmit={(input) =>
          convertOpenItem.mutate(input, {
            onSuccess: () => setConversionItem(null),
          })
        }
      />
      <ConvertOpenItemToConstraintModal
        item={constraintItem}
        open={constraintItem !== null}
        services={snapshotQuery.data?.serviceGraph.nodes ?? []}
        saving={convertToConstraint.isPending}
        error={constraintError}
        onOpenChange={(open) => {
          if (!open) {
            convertToConstraint.reset();
            setConstraintItem(null);
          }
        }}
        onSubmit={(input) =>
          convertToConstraint.mutate(input, {
            onSuccess: () => setConstraintItem(null),
          })
        }
      />
      <ConvertOpenItemToRiskModal
        item={riskItem}
        open={riskItem !== null}
        services={snapshotQuery.data?.serviceGraph.nodes ?? []}
        saving={convertToRisk.isPending}
        error={riskError}
        onOpenChange={(open) => {
          if (!open) {
            convertToRisk.reset();
            setRiskItem(null);
          }
        }}
        onSubmit={(input) =>
          convertToRisk.mutate(input, {
            onSuccess: () => setRiskItem(null),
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
    <aside className="sticky top-24 max-h-screen overflow-y-auto hide-scrollbar bg-paper border-r border-rule p-7 pb-10">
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
        <h2 className="mb-3.5 text-xs font-medium uppercase tracking-widest text-ink-4">
          Open items
        </h2>
        <OpenItemsContent />
      </section>
    </aside>
  );
}
