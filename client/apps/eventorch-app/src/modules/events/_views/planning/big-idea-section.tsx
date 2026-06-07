'use client';

import {Button} from '@eventorch/ui/components/button';
import {Icon} from '@eventorch/ui/lib/icons/icon';
import {MultiSelect} from '@eventorch/ui/lib/inputs/multi-select';
import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {useParams} from 'next/navigation';
import {FormProvider, useForm} from 'react-hook-form';
import type {
  EventBigIdea,
  EventBigIdeaExperiencePrinciple,
  BigIdeaStatus,
} from '../../types/corporate-planning';
import {
  useBigIdea,
  useGenerateBigIdeaMutation,
  useRegenerateBigIdeaSectionMutation,
  useExportBigIdeaMutation,
  usePlanningDashboardSnapshotByEvent,
  useCreateBigIdeaReviewLinkMutation,
  useBigIdeaReviewStatus,
} from '../../hooks/use-corporate-plan';
import type {ClientContact} from '../../components/client-contact-picker';

// ---- shared primitives ----

function SectionLabel({children}: { readonly children: React.ReactNode }) {
  return (
    <div className="text-[10.5px] font-medium tracking-[0.14em] uppercase text-ink-4 mb-1.5">
      {children}
    </div>
  );
}

function BodyText({
                    children,
                    className,
                  }: {
  readonly children: React.ReactNode;
  readonly className?: string;
}) {
  return (
    <p className={`text-[13.5px] leading-[1.6] text-ink-2 m-0 ${className ?? ''}`}>
      {children}
    </p>
  );
}

function FieldRow({
                    label,
                    text,
                  }: {
  readonly label: string;
  readonly text: string | null | undefined;
}) {
  if (!text) return null;
  return (
    <div className="grid grid-cols-[160px_minmax(0,1fr)] gap-4 py-3 border-t border-rule first:border-t-0">
      <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4 pt-0.5">
        {label}
      </span>
      <span className="text-[13.5px] leading-[1.55] text-ink-2">{text}</span>
    </div>
  );
}

function StatusBadge({status}: { readonly status: BigIdeaStatus | null }) {
  if (!status) return null;
  const map: Record<BigIdeaStatus, { label: string; cls: string }> = {
    GENERATED: {label: 'Generated', cls: 'bg-accent-tint text-accent'},
    UNDER_REVIEW: {label: 'Under Review', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400'},
    APPROVED: {label: 'Approved', cls: 'bg-green-500/10 text-green-700 dark:text-green-400'},
    CHANGES_REQUESTED: {
      label: 'Changes Requested',
      cls: 'bg-orange-500/10 text-orange-700 dark:text-orange-400',
    },
  };
  const {label, cls} = map[status] ?? {label: status, cls: 'bg-paper-3 text-ink-3'};
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-medium ${cls}`}>
      {label}
    </span>
  );
}

function BigIdeaReviewPanel({
                              planId,
                              bigIdeaStatus,
                              clientContactsJson,
                            }: {
  readonly planId?: string;
  readonly bigIdeaStatus: BigIdeaStatus | null;
  readonly clientContactsJson?: string | null;
}) {
  const reviewQuery = useBigIdeaReviewStatus(planId);
  const createReviewMutation = useCreateBigIdeaReviewLinkMutation(planId);
  const recipientForm = useForm<{ recipients: string[] }>({
    defaultValues: {recipients: []},
  });
  const selectedEmails = recipientForm.watch('recipients');
  const [error, setError] = useState<string | null>(null);
  const review = reviewQuery.data;
  const contacts = parseClientContacts(clientContactsJson);
  const pendingRecipients = review?.recipients.filter(
    (recipient) => recipient.status === 'PENDING' && !recipient.expired,
  ) ?? [];
  const changeRequests = review?.recipients.filter(
    (recipient) => recipient.status === 'CHANGES_REQUESTED',
  ) ?? [];

  if (bigIdeaStatus === 'APPROVED') {
    return (
      <div
        className="flex items-center gap-2 px-4 py-3 rounded-lg bg-ok-tint border border-ok/20 text-ok text-[12.5px]">
        <Icon name="Check" size={14}/>
        Big Idea Blueprint approved - plan readiness check satisfied.
      </div>
    );
  }

  if (reviewQuery.isLoading) {
    return (
      <div className="px-4 py-3 rounded-lg border border-rule text-[12.5px] text-ink-4">
        Loading review status...
      </div>
    );
  }

  if (pendingRecipients.length > 0 && changeRequests.length === 0) {
    return (
      <div className="flex items-start gap-3 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
        <Icon name="Clock" size={14} className="text-amber-600 mt-0.5 shrink-0"/>
        <div>
          <div className="text-[12.5px] font-medium text-ink">Awaiting client review</div>
          <p className="text-[12px] text-ink-3 m-0 mt-0.5">
            Sent to {formatRecipientNames(pendingRecipients)}.
          </p>
        </div>
      </div>
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    createReviewMutation.mutate(
      selectedEmails,
      {
        onSuccess: () => recipientForm.reset({recipients: []}),
        onError: () => setError('Failed to send the review request. Check the email configuration and try again.'),
      },
    );
  }

  return (
    <div className="space-y-3">
      {changeRequests.length > 0 ? (
        <div className="px-4 py-3 rounded-lg bg-orange-500/10 border border-orange-500/20">
          <div className="flex items-center gap-2 text-[12.5px] font-medium text-orange-700 dark:text-orange-400">
            <Icon name="AlertTriangle" size={14}/>
            Client changes requested
          </div>
          <div className="mt-2 space-y-2">
            {changeRequests.map((recipient) => (
              <div key={recipient.clientEmail ?? recipient.clientName}>
                <div className="text-[11.5px] font-medium text-ink">
                  {recipient.clientName || recipient.clientEmail}
                </div>
                {recipient.clientComment ? (
                  <p className="text-[12px] leading-[1.55] text-ink-3 m-0 mt-0.5">
                    {recipient.clientComment}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-lg bg-accent-tint border border-accent/20"
      >
        <div className="text-[12.5px] font-medium text-ink">
          {changeRequests.length > 0 ? 'Send revised blueprint' : 'Send for client approval'}
        </div>
        <p className="text-[12px] text-ink-3 m-0 mt-0.5">
          Select one or more saved client contacts. Each recipient receives a secure review link.
        </p>
        {contacts.length > 0 ? (
          <FormProvider {...recipientForm}>
            <div className="mt-3">
              <MultiSelect
                name="recipients"
                options={contacts.map((contact) => ({
                  value: contact.email,
                  label: `${contact.name} · ${contact.email} · ${contact.role}`,
                }))}
                placeholder="Select client contacts"
                className="min-h-10 bg-eo-card w-full"
              />
            </div>
          </FormProvider>
        ) : (
          <p className="text-[12px] text-danger m-0 mt-3">
            No client contacts are saved for this event. Add contacts in the event details first.
          </p>
        )}
        <div className="flex items-center justify-between gap-3 mt-3">
          {error ? <p className="text-[12px] text-danger m-0">{error}</p> : <span/>}
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!planId || selectedEmails.length === 0 || createReviewMutation.isPending}
          >
            <Icon name="ExternalLink" size={13}/>
            {createReviewMutation.isPending
              ? 'Sending...'
              : `Send to ${selectedEmails.length || 0} client${selectedEmails.length === 1 ? '' : 's'}`}
          </Button>
        </div>
      </form>
    </div>
  );
}

function parseClientContacts(value?: string | null): ClientContact[] {
  if (!value) return [];
  try {
    const contacts = JSON.parse(value) as ClientContact[];
    return contacts.filter((contact) => contact.name && contact.email);
  } catch {
    return [];
  }
}

function formatRecipientNames(
  recipients: readonly { clientName: string | null; clientEmail: string | null }[],
): string {
  return recipients
    .map((recipient) => recipient.clientName || recipient.clientEmail)
    .filter(Boolean)
    .join(', ');
}

// ---- expandable section wrapper ----

function CollapsibleSection({
                              title,
                              sectionKey,
                              children,
                              planId,
                              regenerationDisabled = false,
                              defaultOpen = false,
                            }: {
  readonly title: string;
  readonly sectionKey?: string;
  readonly children: React.ReactNode;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const regenMutation = useRegenerateBigIdeaSectionMutation(planId);
  const isPending = regenMutation.isPending;
  const isError = regenMutation.isError;

  return (
    <div className="border-t border-rule">
      {/* header row */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-6 py-3.5 text-left hover:bg-paper-2 transition-colors"
      >
        <span className="text-[12px] font-medium tracking-[0.1em] uppercase text-ink-4">
          {title}
        </span>
        <Icon
          name={open ? 'ChevronUp' : 'ChevronRight'}
          size={14}
          className="text-ink-4"
        />
      </button>

      {/* body */}
      {open && (
        <div className={`px-6 pb-5 ${isPending ? 'opacity-50 pointer-events-none' : ''}`}>
          {children}
          {sectionKey && planId && (
            <div className="mt-4 pt-3.5 border-t border-rule">
              <button
                type="button"
                disabled={isPending || regenerationDisabled}
                onClick={() => regenMutation.mutate(sectionKey)}
                title={regenerationDisabled ? 'Approved blueprints cannot be regenerated.' : undefined}
                className={[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors',
                  isPending || regenerationDisabled
                    ? 'text-ink-4 cursor-not-allowed'
                    : isError
                      ? 'text-danger hover:bg-danger/8'
                      : 'text-ink-4 hover:text-ink hover:bg-paper-3',
                ].join(' ')}
              >
                {isPending ? (
                  <span
                    className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin"/>
                ) : isError ? (
                  <Icon name="AlertTriangle" size={12}/>
                ) : (
                  <Icon name="RefreshCw" size={12}/>
                )}
                {isPending ? 'Regenerating…' : isError ? 'Failed — retry' : 'Regenerate section'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- executive summary ----

function ExecutiveSummaryCard({bigIdea}: { readonly bigIdea: EventBigIdea }) {
  return (
    <>
      {/* Dark header – business objective + big idea */}
      <div className="px-6 pt-6 pb-5 bg-inverse-surface text-inverse-ink">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="text-[10.5px] font-medium tracking-[0.14em] uppercase text-inverse-muted">
            Business Objective
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={bigIdea.status}/>
            {bigIdea.version != null && (
              <span className="text-[10px] text-inverse-muted">v{bigIdea.version}</span>
            )}
          </div>
        </div>
        <p className="text-[15px] leading-[1.6] text-inverse-muted m-0">
          {bigIdea.businessObjective}
        </p>

        {bigIdea.singleMindedProposition && (
          <div className="mt-4 mb-1">
            <div className="text-[10.5px] font-medium tracking-[0.14em] uppercase text-inverse-muted mb-1.5">
              Strategic Proposition
            </div>
            <p className="text-[13.5px] leading-[1.55] text-inverse-muted/80 italic m-0">
              {bigIdea.singleMindedProposition}
            </p>
          </div>
        )}

        <div className="mt-5 mb-1 text-[10.5px] font-medium tracking-[0.14em] uppercase text-inverse-muted">
          The Big Idea
        </div>
        <p className="font-serif text-[22px] leading-[1.35] text-inverse-ink m-0 text-balance">
          {bigIdea.bigIdea}
        </p>
      </div>

      {/* Theme / tagline / rationale */}
      <div className="px-6 py-5 bg-eo-card border-t border-rule">
        <div className="grid grid-cols-[auto_1fr] gap-8 items-start">
          <div>
            <SectionLabel>Theme</SectionLabel>
            <div className="font-serif text-[26px] font-medium tracking-[-0.01em] text-ink leading-tight">
              {bigIdea.theme}
            </div>
            <div className="text-[13px] text-accent mt-1 font-medium italic">
              {bigIdea.tagline}
            </div>
            {bigIdea.keyMessage && (
              <div className="mt-3 text-[12px] text-ink-3 leading-[1.5] max-w-[240px]">
                {bigIdea.keyMessage}
              </div>
            )}
          </div>
          <div className="border-l border-rule pl-8">
            <SectionLabel>Rationale</SectionLabel>
            <BodyText>{bigIdea.rationale}</BodyText>
          </div>
        </div>
      </div>
    </>
  );
}

// ---- strategic foundation ----

function StrategicFoundationSection({
                                      bigIdea,
                                      planId,
                                      regenerationDisabled,
                                    }: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
}) {
  const hasContent =
    bigIdea.businessContext ||
    bigIdea.strategicPriority ||
    bigIdea.strategicTension ||
    bigIdea.audienceInsight;

  if (!hasContent) return null;

  return (
    <CollapsibleSection
      title="Strategic Foundation"
      sectionKey="strategic-foundation"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
    >
      <div className="mt-1">
        <FieldRow label="Business Context" text={bigIdea.businessContext}/>
        <FieldRow label="Strategic Priority" text={bigIdea.strategicPriority}/>
        <FieldRow label="Strategic Tension" text={bigIdea.strategicTension}/>
        <FieldRow label="Audience Insight" text={bigIdea.audienceInsight}/>
        {bigIdea.organizationalRelevance && (
          <FieldRow label="Org Relevance" text={bigIdea.organizationalRelevance}/>
        )}
        {bigIdea.distinctiveness && (
          <FieldRow label="Distinctiveness" text={bigIdea.distinctiveness}/>
        )}
      </div>
    </CollapsibleSection>
  );
}

// ---- audience section ----

function AudienceSection({
                           bigIdea,
                           planId,
                           regenerationDisabled,
                         }: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
}) {
  const hasAudience =
    bigIdea.primaryAudience ||
    bigIdea.currentAudienceState ||
    bigIdea.desiredAudienceState;
  const hasTransformation = bigIdea.audienceTransformation != null;

  if (!hasAudience && !hasTransformation) return null;

  const t = bigIdea.audienceTransformation;

  return (
    <CollapsibleSection
      title="Audience"
      sectionKey="audience"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
    >
      <div className="mt-1">
        <FieldRow label="Primary Audience" text={bigIdea.primaryAudience}/>
        <FieldRow label="Current State" text={bigIdea.currentAudienceState}/>
        <FieldRow label="Desired State" text={bigIdea.desiredAudienceState}/>
      </div>
      {t && (
        <div className="mt-4">
          <SectionLabel>Audience Transformation</SectionLabel>
          <div className="rounded-lg border border-rule overflow-hidden">
            <div
              className="grid grid-cols-3 text-[10.5px] font-medium tracking-[0.1em] uppercase text-ink-4 bg-paper-2 px-4 py-2.5">
              <span>Dimension</span>
              <span>Before</span>
              <span>After</span>
            </div>
            {[
              {dim: 'Think', before: t.thinkBefore, after: t.thinkAfter},
              {dim: 'Feel', before: t.feelBefore, after: t.feelAfter},
              {dim: 'Do', before: t.doBefore, after: t.doAfter},
            ]
              .filter((r) => r.before || r.after)
              .map((row) => (
                <div
                  key={row.dim}
                  className="grid grid-cols-3 gap-3 px-4 py-3 border-t border-rule text-[13px] leading-[1.5]"
                >
                  <span className="font-medium text-ink-3 text-[11px] uppercase tracking-wider pt-0.5">
                    {row.dim}
                  </span>
                  <span className="text-ink-3">{row.before ?? '—'}</span>
                  <span className="text-ink-2">{row.after ?? '—'}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </CollapsibleSection>
  );
}

// ---- experience principles ----

function PrincipleCard({principle}: { readonly principle: EventBigIdeaExperiencePrinciple }) {
  return (
    <div className="rounded-lg border border-rule p-4 flex flex-col gap-1.5">
      <div className="text-[12.5px] font-semibold text-ink">{principle.title}</div>
      {principle.description && (
        <p className="text-[13px] leading-[1.55] text-ink-3 m-0">{principle.description}</p>
      )}
      {principle.planningImplication && (
        <div className="mt-1 flex items-start gap-1.5">
          <Icon name="ChevronRight" size={11} className="text-accent mt-0.5 flex-shrink-0"/>
          <span className="text-[12px] text-accent">{principle.planningImplication}</span>
        </div>
      )}
    </div>
  );
}

function ExperiencePrinciplesSection({
                                       bigIdea,
                                       planId,
                                       regenerationDisabled,
                                     }: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
}) {
  if (!bigIdea.experiencePrinciples?.length) return null;

  return (
    <CollapsibleSection
      title="Experience Principles"
      sectionKey="experience-principles"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
    >
      <div className="mt-2 grid gap-2.5">
        {bigIdea.experiencePrinciples.map((p) => (
          <PrincipleCard key={p.title} principle={p}/>
        ))}
      </div>
    </CollapsibleSection>
  );
}

// ---- application guide ----

type ApplicationCategory = {
  readonly label: string;
  readonly key: keyof NonNullable<EventBigIdea['applicationGuide']>;
};

const APP_CATEGORIES: readonly ApplicationCategory[] = [
  {label: 'Pre-event Communication', key: 'preEventCommunication'},
  {label: 'Arrival Moment', key: 'arrivalMoment'},
  {label: 'Opening Keynote', key: 'openingKeynote'},
  {label: 'Leadership Content', key: 'leadershipContent'},
  {label: 'Agenda Flow', key: 'agenda'},
  {label: 'Workshops', key: 'workshops'},
  {label: 'Networking', key: 'networking'},
  {label: 'Client Commitment', key: 'clientCommitment'},
  {label: 'Awards', key: 'awards'},
  {label: 'Visual Design', key: 'visualDesign'},
  {label: 'Closing Moment', key: 'closingMoment'},
  {label: 'Post-event Activation', key: 'postEvent'},
];

function ApplicationGuideSection({
                                   bigIdea,
                                   planId,
                                   regenerationDisabled,
                                 }: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
}) {
  const guide = bigIdea.applicationGuide;
  if (!guide) return null;

  const populated = APP_CATEGORIES.filter((c) => guide[c.key] != null);
  if (!populated.length) return null;

  return (
    <CollapsibleSection
      title="Application Guide"
      sectionKey="application-guide"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
    >
      <div className="mt-1">
        {populated.map((c) => (
          <FieldRow key={c.key} label={c.label} text={guide[c.key] as string}/>
        ))}
      </div>
    </CollapsibleSection>
  );
}

// ---- visual direction ----

function TagList({items, className}: { readonly items: readonly string[]; readonly className?: string }) {
  if (!items?.length) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className ?? ''}`}>
      {items.map((item) => (
        <span
          key={item}
          className="inline-flex items-center px-2 py-0.5 rounded-md bg-paper-3 text-[12px] text-ink-2"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function AvoidTag({text}: { readonly text: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-danger/8 text-[12px] text-danger">
      <Icon name="X" size={10}/>
      {text}
    </span>
  );
}

function VisualDirectionSection({
                                  bigIdea,
                                  planId,
                                  regenerationDisabled,
                                }: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
}) {
  const vd = bigIdea.visualDirection;
  if (!vd) return null;

  return (
    <CollapsibleSection
      title="Visual & Verbal Direction"
      sectionKey="visual-direction"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
    >
      <div className="mt-1">
        <FieldRow label="Tone of Voice" text={vd.toneOfVoice}/>
        <FieldRow label="Stage Direction" text={vd.stageDirection}/>
        <FieldRow label="Brand Guardrails" text={vd.brandGuardrails}/>
        {vd.keyWords?.length > 0 && (
          <div className="py-3 border-t border-rule first:border-t-0">
            <span className="block text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4 mb-2">
              Key Words
            </span>
            <TagList items={vd.keyWords}/>
          </div>
        )}
        {vd.visualMetaphors?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4 mb-2">
              Visual Metaphors
            </span>
            <TagList items={vd.visualMetaphors}/>
          </div>
        )}
        {vd.thingsToAvoid?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4 mb-2">
              Things to Avoid
            </span>
            <div className="flex flex-wrap gap-1.5">
              {vd.thingsToAvoid.map((item) => (
                <AvoidTag key={item} text={item}/>
              ))}
            </div>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}

// ---- ai metadata ----

function AiMetadataSection({bigIdea}: { readonly bigIdea: EventBigIdea }) {
  const meta = bigIdea.aiMetadata;
  if (!meta) return null;

  const hasContent =
    meta.confidenceScore != null ||
    meta.assumptions?.length ||
    meta.warnings?.length ||
    meta.missingInputs?.length;

  if (!hasContent) return null;

  return (
    <CollapsibleSection title="AI Metadata">
      <div className="mt-1">
        {meta.confidenceScore != null && (
          <div className="py-3 border-t border-rule first:border-t-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4">
                Confidence
              </span>
              <span className="text-[12px] font-medium text-ink-2">{meta.confidenceScore}%</span>
            </div>
            <div className="h-1.5 bg-paper-3 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all"
                style={{width: `${meta.confidenceScore}%`}}
              />
            </div>
          </div>
        )}
        {meta.assumptions?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4 mb-2">
              Assumptions
            </span>
            <ul className="space-y-1">
              {meta.assumptions.map((a) => (
                <li key={a} className="flex gap-2 text-[13px] text-ink-3 leading-[1.5]">
                  <span className="text-accent mt-0.5 flex-shrink-0">·</span>
                  {a}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.warnings?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span
              className="block text-[11px] font-medium tracking-[0.1em] uppercase text-amber-600 dark:text-amber-400 mb-2">
              Warnings
            </span>
            <ul className="space-y-1">
              {meta.warnings.map((w) => (
                <li key={w} className="flex gap-2 text-[13px] text-amber-700 dark:text-amber-300 leading-[1.5]">
                  <Icon name="AlertTriangle" size={13} className="flex-shrink-0 mt-0.5"/>
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.missingInputs?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4 mb-2">
              Missing Inputs
            </span>
            <ul className="space-y-1">
              {meta.missingInputs.map((m) => (
                <li key={m} className="flex gap-2 text-[13px] text-ink-3 leading-[1.5]">
                  <Icon name="InfoCircle" size={13} className="text-ink-4 flex-shrink-0 mt-0.5"/>
                  {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}

// ---- main blueprint card ----

export function BigIdeaBlueprintCard({
                                       bigIdea,
                                       planId,
                                       onRegenerate,
                                       isRegenerating,
                                       onExport,
                                       isExporting,
                                     }: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly onRegenerate?: () => void;
  readonly isRegenerating?: boolean;
  readonly onExport?: (format: 'pdf' | 'docx') => void;
  readonly isExporting?: boolean;
}) {
  const regenerationDisabled = bigIdea.status === 'APPROVED';

  return (
    <div className="mt-5 border border-rule rounded-xl overflow-hidden">
      <ExecutiveSummaryCard bigIdea={bigIdea}/>
      <StrategicFoundationSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
      />
      <AudienceSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
      />
      <ExperiencePrinciplesSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
      />
      <ApplicationGuideSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
      />
      <VisualDirectionSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
      />
      <AiMetadataSection bigIdea={bigIdea}/>
      {onRegenerate || onExport ? (
        <div className="flex items-center gap-2 px-6 py-4 border-t border-rule bg-paper-2">
          {onRegenerate ? (
            <button
              type="button"
              disabled={!planId || isRegenerating || regenerationDisabled}
              onClick={onRegenerate}
              title={regenerationDisabled ? 'Approved blueprints cannot be regenerated.' : undefined}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium text-ink-4 hover:text-ink hover:bg-paper-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isRegenerating ? (
                <span
                  className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin"/>
              ) : (
                <Icon name="RefreshCw" size={12}/>
              )}
              {isRegenerating ? 'Regenerating…' : 'Regenerate Blueprint'}
            </button>
          ) : null}
          {onExport ? (
            <>
              <div className="flex-1"/>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => onExport('pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium text-ink-4 hover:text-ink hover:bg-paper-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? (
                  <span
                    className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin"/>
                ) : (
                  <Icon name="Download" size={12}/>
                )}
                Export PDF
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => onExport('docx')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium text-ink-4 hover:text-ink hover:bg-paper-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon name="FileText" size={12}/>
                Export DOCX
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// ---- section root ----

export function BigIdeaSection() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;

  const bigIdeaQuery = useBigIdea(planId);
  const generateMutation = useGenerateBigIdeaMutation(planId);
  const exportMutation = useExportBigIdeaMutation(planId);
  const [error, setError] = useState<string | null>(null);

  const bigIdea = bigIdeaQuery.data;
  const isLoading = bigIdeaQuery.isLoading;
  const isGenerating = generateMutation.isPending;

  function handleGenerate() {
    setError(null);
    generateMutation.mutate(undefined, {
      onError: () => setError('Failed to generate the Big Idea. Check AI configuration.'),
    });
  }

  async function handleExport(format: 'pdf' | 'docx') {
    setError(null);
    try {
      const blob = await exportMutation.mutateAsync(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `big-idea-blueprint.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError('Export failed. Please try again.');
    }
  }

  if (isLoading) {
    return (
      <div className="h-10 flex items-center">
        <span className="text-[13px] text-ink-4">Loading…</span>
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div className="mt-4 border border-rule rounded-xl px-6 py-8 text-center bg-eo-card">
        <div className="inline-flex items-center gap-2 text-ink-4 text-[13.5px]">
          <span
            className="inline-block w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin"/>
          Crafting your Big Idea Blueprint…
        </div>
        <p className="text-[12px] text-ink-5 mt-2 m-0">
          The strategy engine is analysing your brief. This takes 15–45 seconds.
        </p>
      </div>
    );
  }

  const hasBlueprintContent = !!(bigIdea?.bigIdea || bigIdea?.businessObjective || bigIdea?.theme);
  const hasStaleBlueprintAttempt = bigIdea != null && !hasBlueprintContent;

  if (!bigIdea || !hasBlueprintContent) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <div className="border border-rule rounded-xl px-6 py-7 bg-eo-card">
          <div className="flex items-start gap-4">
            <div
              className={`flex-shrink-0 w-8 h-8 rounded-full grid place-items-center mt-0.5 ${hasStaleBlueprintAttempt ? 'bg-amber-500/10' : 'bg-accent-tint'}`}>
              <Icon
                name={hasStaleBlueprintAttempt ? 'AlertTriangle' : 'InfoCircle'}
                size={16}
                className={hasStaleBlueprintAttempt ? 'text-amber-500' : 'text-accent'}
              />
            </div>
            <div>
              <div className="font-medium text-[14px] text-ink mb-1">
                {hasStaleBlueprintAttempt
                  ? 'Blueprint generation incomplete — regenerate to try again'
                  : 'Generate the Big Idea Blueprint'}
              </div>
              <p className="text-[13px] leading-[1.55] text-ink-3 m-0 max-w-[520px]">
                {hasStaleBlueprintAttempt
                  ? 'A previous generation attempt completed but returned no content. This usually indicates a transient AI response issue. Regenerate to try again — your event brief data is intact.'
                  : 'The Big Idea Blueprint is the central strategic concept that connects your business objectives to every element of the event — from opening keynote to post-event activation.'}
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!planId}
              onClick={handleGenerate}
            >
              <Icon name="LucideSparkles" size={14}/>
              {hasStaleBlueprintAttempt ? 'Regenerate Blueprint' : 'Generate the Big Idea Blueprint'}
            </Button>
          </div>
          {error ? (
            <p className="text-[12px] text-danger mt-3 m-0">{error}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <BigIdeaBlueprintCard
        bigIdea={bigIdea}
        planId={planId}
        onRegenerate={handleGenerate}
        isRegenerating={isGenerating}
        onExport={handleExport}
        isExporting={exportMutation.isPending}
      />
      <BigIdeaReviewPanel
        planId={planId}
        bigIdeaStatus={bigIdea.status}
        clientContactsJson={snapshotQuery.data?.overview.clientContactsJson}
      />
      {error ? <p className="text-[12px] text-danger m-0">{error}</p> : null}
    </div>
  );
}

// ---- full-screen blueprint modal ----

function BigIdeaModal({
                        open,
                        onOpenChange,
                        bigIdea,
                        planId,
                        clientContactsJson,
                        onGenerate,
                        isGenerating,
                        onExport,
                        isExporting,
                        error,
                      }: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly bigIdea: EventBigIdea;
  readonly planId: string | undefined;
  readonly clientContactsJson?: string | null;
  readonly onGenerate: () => void;
  readonly isGenerating: boolean;
  readonly onExport: (format: 'pdf' | 'docx') => void;
  readonly isExporting: boolean;
  readonly error: string | null;
}) {
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handler);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handler);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* blur backdrop — purely visual */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-md pointer-events-none"/>
      {/* click-to-close layer + panel centering */}
      <div
        className="absolute inset-0 flex items-start justify-center py-10 px-4"
        onClick={() => onOpenChange(false)}
      >
        {/* panel — scrolls natively; no Radix scroll-lock interference */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Big Idea Blueprint"
          className="relative w-full max-w-225 bg-paper rounded-2xl shadow-2xl border border-rule overflow-y-auto max-h-[calc(100vh-80px)] pb-8 hide-scrollbar"
          onClick={(e) => e.stopPropagation()}
        >
          {/* sticky header — sticks inside the panel's own scroll container */}
          <div
            className="sticky top-0 z-10 flex items-center gap-3 px-6 py-4 border-b border-rule bg-paper rounded-t-2xl">
            <Icon name="LucideSparkles" size={14} className="text-accent shrink-0"/>
            <span className="text-[13.5px] font-semibold text-ink">Big Idea Blueprint</span>
            <StatusBadge status={bigIdea.status}/>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="text-ink-4 hover:text-ink transition-colors p-1.5 rounded-md hover:bg-paper-3"
              >
                <Icon name="X" size={15}/>
                <span className="sr-only">Close</span>
              </button>
            </div>
          </div>

          <BigIdeaBlueprintCard
            bigIdea={bigIdea}
            planId={planId}
            onRegenerate={onGenerate}
            isRegenerating={isGenerating}
            onExport={onExport}
            isExporting={isExporting}
          />
          <div className="px-5 pt-4">
            <BigIdeaReviewPanel
              planId={planId}
              bigIdeaStatus={bigIdea.status}
              clientContactsJson={clientContactsJson}
            />
          </div>

          {error ? <p className="text-[12px] text-danger px-5 pb-4 m-0">{error}</p> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---- sidebar entry card ----

export function BigIdeaSidebarCard() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;

  const bigIdeaQuery = useBigIdea(planId);
  const generateMutation = useGenerateBigIdeaMutation(planId);
  const exportMutation = useExportBigIdeaMutation(planId);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bigIdea = bigIdeaQuery.data;
  const isLoading = bigIdeaQuery.isLoading;
  const isGenerating = generateMutation.isPending;
  const hasBlueprintContent = !!(bigIdea?.bigIdea || bigIdea?.businessObjective || bigIdea?.theme);

  function handleGenerate() {
    setError(null);
    generateMutation.mutate(undefined, {
      onError: () => setError('Failed to generate. Check AI configuration.'),
    });
  }

  async function handleExport(format: 'pdf' | 'docx') {
    setError(null);
    try {
      const blob = await exportMutation.mutateAsync(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `big-idea-blueprint.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError('Export failed. Please try again.');
    }
  }

  return (
    <>
      <div className="bg-eo-card border border-rule rounded-lg overflow-hidden">
        {/* header row */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-rule">
          <div className="flex items-center gap-2">
            <Icon name="LucideSparkles" size={13} className="text-accent"/>
            <span className="text-[11px] font-semibold text-ink tracking-[0.05em]">The Big Idea</span>
          </div>
          {bigIdea && hasBlueprintContent ? <StatusBadge status={bigIdea.status}/> : null}
        </div>

        {/* body */}
        {isLoading ? (
          <div className="px-4 py-3 text-[12px] text-ink-4">Loading…</div>
        ) : isGenerating ? (
          <div className="px-4 py-3 flex items-center gap-2 text-[12px] text-ink-4">
            <span
              className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin"/>
            Generating blueprint…
          </div>
        ) : bigIdea && hasBlueprintContent ? (
          <div className="px-4 py-3.5">
            <p className="font-serif text-[14px] leading-[1.4] text-ink mb-3 line-clamp-3">
              {bigIdea.bigIdea}
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="w-full text-center text-[11.5px] font-medium text-accent py-1.5 rounded-md hover:bg-accent-tint border border-accent/20 transition-colors"
            >
              View Blueprint
            </button>
          </div>
        ) : (
          <div className="px-4 py-3.5">
            <p className="text-[12px] text-ink-3 leading-[1.45] mb-3">
              Generate the strategic concept for this event.
            </p>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full justify-center"
              disabled={!planId}
              onClick={handleGenerate}
            >
              <Icon name="LucideSparkles" size={13}/>
              Generate Blueprint
            </Button>
            {error ? <p className="text-[11px] text-danger mt-2 m-0">{error}</p> : null}
          </div>
        )}
      </div>

      {bigIdea && hasBlueprintContent ? (
        <BigIdeaModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          bigIdea={bigIdea}
          planId={planId}
          clientContactsJson={snapshotQuery.data?.overview.clientContactsJson}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          onExport={handleExport}
          isExporting={exportMutation.isPending}
          error={error}
        />
      ) : null}
    </>
  );
}
