'use client';

import { SuggestionBadge } from '@eventorch/ui/components/suggestion-badge';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getApiErrorMessage } from '@/lib/tools/api-error-message';
import { DesignShell } from './shared/design-shell';
import type { EventorchData } from './shared/design-types';
import { streamClass, toneClass } from './shared/design-utils';
import {
  buildPlanningIssueAnswer,
  isApprovedPlanStatus,
} from './plan-dashboard-helpers';
import { useState } from 'react';
import {
  useApprovePlanMutation,
  useCreateServiceRequirementMutation,
  useDismissPlanningIssueMutation,
  useOpenPlanningIssues,
  usePlanningDashboardSnapshotByEvent,
  useResolveMissingFieldMutation,
  useResolvePlanningIssueMutation,
} from '../../hooks/use-corporate-plan';
import { OpenItemsPanel, type OpenItem } from '../planning/open-items-panel';
import { AddServiceForm } from '../planning/add-service-form';
import type { WorkstreamOption } from '../planning/service-edit-form';
import { BigIdeaSection } from '../planning/big-idea-section';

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

function computeDayCount(dateRange: string | null): string | null {
  if (!dateRange) return null;
  const dates = dateRange.match(/([A-Z][a-z]+ \d{1,2}, \d{4})/g);
  if (!dates || dates.length < 2) return null;
  const start = new Date(dates[0]);
  const end = new Date(dates[1]);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
  const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return days > 0 ? `${days} day${days > 1 ? 's' : ''}` : null;
}

function EventMeta({ data }: { readonly data: EventorchData }) {
  const dayCount = computeDayCount(data.event.dates);
  const meta = [
    { label: 'Venue', value: data.event.venue ?? 'Not captured', sub: data.event.venue ? (data.event.venueAddress ?? 'Not in brief') : 'Not in brief', isPast: false },
    {
      label: 'Dates',
      value: data.event.dates ?? 'Not captured',
      sub: dayCount ?? (data.event.dates ? null : 'No dates set'),
      isPast: data.event.isDatePast,
    },
    {
      label: 'Audience',
      value: data.event.attendees === null ? 'Not captured' : String(data.event.attendees),
      sub: data.event.attendees !== null ? 'Expected attendance' : 'Not specified',
      isPast: false,
    },
    { label: 'Budget', value: data.event.budgetLabel ?? 'Not captured', sub: data.event.budgetLabel ? 'Planning budget' : 'Not specified', isPast: false },
  ];

  return (
    <div className="grid grid-cols-4 gap-6 py-5 border-t border-b border-rule mb-10">
      {meta.map((item) => (
        <div key={item.label}>
          <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">{item.label}</div>
          <div className={`font-serif text-[18px] ${item.isPast ? 'text-danger' : 'text-ink'}`}>
            {item.value}
            {item.isPast ? <span className="ml-2 text-[11px] font-sans font-medium bg-danger/10 text-danger px-1.5 py-0.5 rounded-full">Past</span> : null}
          </div>
          {item.sub ? <div className="text-ink-4 text-[12px] mt-0.5">{item.sub}</div> : null}
        </div>
      ))}
    </div>
  );
}

function Objectives({ data }: { readonly data: EventorchData }) {
  if (data.objectives.length === 0) {
    return <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">No objectives are present in the current plan.</p>;
  }

  return (
    <ol className="grid border-t border-b border-rule m-0 p-0">
      {data.objectives.map((objective, index) => (
        <li className="grid grid-cols-[54px_minmax(0,1fr)] gap-[18px] items-start py-4 border-t border-rule first:border-t-0" key={`${objective.text}-${index}`}>
          <span className="font-mono text-[11px] tracking-[0.08em] text-ink-5">1.{index + 1}</span>
          <span className="text-[15px] leading-[1.5] text-ink-2">{objective.text}</span>
        </li>
      ))}
    </ol>
  );
}

function Workstreams({ data, onSelect }: { readonly data: EventorchData; readonly onSelect: (id: string | null) => void }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (data.workstreams.length === 0) {
    return <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">No workstreams are present in the server snapshot.</p>;
  }

  return (
    <div className="bg-eo-card border border-rule rounded-lg py-1 px-[18px]">
      {data.workstreams.map((workstream) => {
        const isSelected = selectedId === workstream.id;
        return (
        <div
          className={`grid grid-cols-[8px_minmax(190px,0.44fr)_minmax(120px,1fr)_42px] gap-3.5 items-center py-3.5 border-t border-rule first:border-t-0 cursor-pointer transition-colors duration-150 ${
            isSelected ? 'bg-accent-tint/30' : 'hover:bg-paper-2'
          }`}
          key={workstream.id}
          onClick={() => {
            const nextId = isSelected ? null : workstream.id;
            setSelectedId(nextId);
            onSelect(nextId);
          }}
        >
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
        );
      })}
    </div>
  );
}

function DefinitionOfDone({ data }: { readonly data: EventorchData }) {
  const items = data.definitionOfDone.items;
  const completed = items.filter((item) => item.complete).length;
  const total = items.length;

  return (
    <div className="bg-eo-card border border-rule rounded-lg overflow-hidden">
      <div className="grid gap-0">
        {items.map((item) => (
          <div
            className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 items-start px-5 py-3.5 border-b border-rule last:border-b-0"
            key={item.code}
          >
            <span
              className={`flex-shrink-0 w-5 h-5 rounded-full grid place-items-center mt-0.5 ${
                item.complete
                  ? 'bg-ok-tint text-ok'
                  : 'bg-warn-tint text-warn'
              }`}
            >
              <Icon name={item.complete ? 'Check' : 'Clock'} size={12} />
            </span>
            <div>
              <div className={`text-[13.5px] font-medium ${item.complete ? 'text-ink' : 'text-ink'}`}>
                {item.label}
              </div>
              <div className="text-[12px] text-ink-4 mt-0.5">{item.detail}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between px-5 py-3 bg-paper-2 border-t border-rule">
        <span className="text-[12px] text-ink-4">
          {completed} of {total} items complete
        </span>
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase tracking-[0.1em] ${
          data.definitionOfDone.canApprove
            ? 'bg-ok-tint text-ok'
            : 'bg-warn-tint text-warn'
        }`}>
          {data.definitionOfDone.canApprove ? 'Ready to approve' : 'Not ready'}
        </span>
      </div>
    </div>
  );
}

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

/**
 * Connected Open Items section. The {@link DesignShell} render prop only hands
 * back the projected `EventorchData`, so this reads the raw planning snapshot
 * and Task 4 hooks directly (keyed on the route `eventId`) to drive the
 * presentational {@link OpenItemsPanel}.
 */
function OpenItems() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const approved = isApprovedPlanStatus(snapshotQuery.data?.overview.status ?? '');

  const issuesQuery = useOpenPlanningIssues(eventId);
  const resolveField = useResolveMissingFieldMutation(planId, eventId);
  const resolveIssue = useResolvePlanningIssueMutation(eventId);
  const dismissIssue = useDismissPlanningIssueMutation(eventId);
  const createService = useCreateServiceRequirementMutation(planId, eventId);

  // Which workstream a planner is adding a service to (set from an empty-workstream gap CTA).
  const [addTarget, setAddTarget] = useState<string | null>(null);

  const workstreams = snapshotQuery.data?.workstreams ?? [];
  const workstreamOptions: WorkstreamOption[] = workstreams.map((workstream) => ({
    id: workstream.code ?? workstream.id,
    label: workstream.name,
  }));

  if (approved) {
    return (
      <div className="bg-eo-card border border-rule rounded-lg px-5 py-6 text-center">
        <p className="text-ink-4 text-[13px] m-0">
          Plan approved — open items are locked for this planning phase.
        </p>
      </div>
    );
  }

  const openItems: OpenItem[] = [
    ...(snapshotQuery.data?.missingFields ?? [])
      .filter((field) => field.status === 'OPEN')
      .map((field): OpenItem => ({
        kind: 'missing-field',
        id: field.id,
        label: field.question ?? field.fieldPath,
        severity: field.severity,
        fieldPath: field.fieldPath,
      })),
    ...(issuesQuery.data ?? []).map((issue): OpenItem => ({
      kind: 'issue',
      id: issue.id,
      label: issue.question,
      severity: toIssueSeverity(issue.severity),
    })),
    ...workstreams
      .filter((workstream) => workstream.serviceIds.length === 0)
      .map((workstream): OpenItem => ({
        kind: 'empty-workstream',
        id: `ws-${workstream.id}`,
        label: `Workstream “${workstream.name}” has no scoped services`,
        severity: 'LOW',
        workstreamId: workstream.code ?? workstream.id,
      })),
  ];

  return (
    <div className="flex flex-col gap-3">
      {addTarget !== null ? (
        <div className="bg-eo-card border border-rule rounded-lg px-5 py-4">
          <h4 className="text-[13px] font-semibold text-ink m-0 mb-3">Add service</h4>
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
                },
                { onSuccess: () => setAddTarget(null) },
              )}
          />
        </div>
      ) : null}
      <OpenItemsPanel
        items={openItems}
        saving={
          resolveField.isPending ||
          resolveIssue.isPending ||
          dismissIssue.isPending ||
          createService.isPending
        }
        onResolveField={(input) => resolveField.mutate(input)}
        onResolveIssue={(input) =>
          resolveIssue.mutate({
            issueId: input.issueId,
            answer: buildPlanningIssueAnswer(input.answer),
          })}
        onDismissIssue={(input) => dismissIssue.mutate(input)}
        onAddService={(input) => setAddTarget(input.workstreamId)}
      />
    </div>
  );
}

function ApprovePlanControl() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;
  const approvePlan = useApprovePlanMutation(eventId);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const approved = isApprovedPlanStatus(snapshot?.overview.status ?? '');
  const canApprove = snapshot?.definitionOfDone.canApprove ?? false;
  const planId = snapshot?.overview.planId;

  if (approved) {
    return (
      <div className="inline-flex items-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-ok-tint text-ok">
        <Icon name="Check" size={14} />
        Plan approved.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!planId || !canApprove || approvePlan.isPending}
        onClick={() => {
          if (!planId) return;
          setErrorMessage(null);
          approvePlan.mutate(planId, {
            onError: (error) =>
              setErrorMessage(
                getApiErrorMessage(error, 'Plan is not ready for approval.'),
              ),
          });
        }}
      >
        {approvePlan.isPending ? 'Approving...' : 'Approve plan'}
      </Button>
      {errorMessage ? (
        <p className="max-w-[280px] text-right text-[12px] leading-[1.4] text-danger m-0">
          {errorMessage}
        </p>
      ) : (
        <p className="max-w-[280px] text-right text-[12px] leading-[1.4] text-inverse-muted m-0">
          {canApprove ? 'Checklist complete.' : 'Complete the checklist first.'}
        </p>
      )}
    </div>
  );
}


function RiskSignalsPanel({ data }: { readonly data: EventorchData }) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : undefined;

  if (!data.risks.length) return null;

  return (
    <div className="bg-eo-card border border-rule rounded-lg overflow-hidden mb-[22px]">
      <div className="px-5 py-3 border-b border-rule">
        <h3 className="text-[11px] font-medium tracking-[0.14em] uppercase text-ink-4 m-0">Risk signals</h3>
      </div>
      <div className="divide-y divide-rule">
        {data.risks.slice(0, 5).map((risk) => (
          <div key={risk.code} className="flex items-start gap-3 px-5 py-3.5">
            <span className={`flex-shrink-0 w-[6px] h-[6px] mt-[7px] rounded-full ${risk.level === 'crit' ? 'bg-warn' : 'bg-accent'}`} />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] leading-[1.5] text-ink-2 m-0">{risk.note}</p>
            </div>
            <Link
              href={eventId ? `/events/${eventId}/execution` : '#'}
              className="flex-shrink-0 text-[11px] text-ink-4 hover:text-accent transition-colors"
              title="View risk in graph"
            >
              <Icon name="ExternalLink" size={12} />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EventorchPlanDashboard() {
  return (
    <DesignShell active="plan">
      {(data, actions) => {
        const selectWorkstream = actions?.selectWorkstream ?? (() => {});
        const suggestions = data.missingFields.map((field) => ({
          id: `${field.serviceCode}-${field.text}`,
          text: field.text,
          meta: field.serviceCode !== 'N/A' ? `Linked to ${field.serviceCode}` : 'Planning field',
        }));

        return (
          <>
            <article className="max-w-[960px] mx-auto px-10 pb-24 pt-14 animate-[eo-fade-in_180ms_ease-out]">
              <div className="inline-flex items-center gap-2.5 mb-4 w-full">
                <span className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">Understanding of the brief</span>
                <span className="flex-1 h-[1px] bg-rule" />
                <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">{data.event.code}</span>
              </div>
              <h1 className={`font-serif text-[52px] font-normal tracking-[-0.02em] leading-[1.05] mb-3 text-balance m-0 ${data.event.isDatePast ? 'text-danger' : 'text-ink'}`}>
                {data.event.name} <em className={`italic ${data.event.isDatePast ? 'text-danger/70' : 'text-accent'}`}>{data.event.classification}</em>
              </h1>
              <p className="font-serif text-[19px] leading-[1.55] text-ink-3 mb-8 max-w-[640px] text-pretty">
                {data.services.length} services across {data.workstreams.length} workstreams,{' '}
                {data.risks.length} risk signal{data.risks.length !== 1 ? 's' : ''}, and {data.missingFields.length} open planning
                field{data.missingFields.length !== 1 ? 's' : ''} are in the current plan.
              </p>

              <EventMeta data={data} />

              <Section num="01" title="Strategic objectives">
                <Objectives data={data} />
                <BigIdeaSection />
              </Section>

              <Section num="02" title="Workstreams">
                <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">
                  Workstream readiness is calculated from the services currently in the plan.
                </p>
                <Workstreams data={data} onSelect={selectWorkstream} />
              </Section>

              <Section num="03" title="Plan checklist">
                <DefinitionOfDone data={data} />
              </Section>

              <Section num="04" title="Open items">
                <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">
                  Resolve open missing fields and planning issues to clear what is
                  blocking the plan.
                </p>
                <OpenItems />
              </Section>

              <Section num="05" title="Risk signals">
                <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">
                  Active risk signals identified in the planning snapshot — each linked to the risk graph.
                </p>
                <RiskSignalsPanel data={data} />
              </Section>

              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-6 items-center p-7 rounded-xl bg-inverse-surface text-inverse-ink mt-14">
                <div>
                  <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">Final review</div>
                  <p className="text-inverse-ink font-serif text-[24px] italic tracking-[-0.01em] leading-[1.3] m-0 mt-2">
                    The plan can move forward when the checklist is complete and The Big Idea is approved.
                  </p>
                  <div className="text-inverse-muted text-[13px] mt-2">
                    Review open fields, service scope, dependency reasons, risk mitigations, and approve The Big Idea.
                  </div>
                </div>
                <ApprovePlanControl />
              </div>
            </article>
            {suggestions.length > 0 ? (
              <div className="fixed bottom-6 left-6 z-40 w-80 max-w-[calc(100vw-2rem)]">
                <SuggestionBadge label="Planning suggestion" suggestions={suggestions} />
              </div>
            ) : null}
          </>
        );
      }}
    </DesignShell>
  );
}
