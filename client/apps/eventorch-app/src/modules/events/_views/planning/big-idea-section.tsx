"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useParams } from "next/navigation";
import Link from "next/link";
import { feedback } from "@/lib/tools/feedback";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { ShareForReviewFlow } from "../dashboards/share-for-review-flow";
import type {
  EventBigIdea,
  EventBigIdeaExperiencePrinciple,
  BigIdeaStatus,
} from "../../types/corporate-planning";
import {
  BigIdeaSummaryEditor,
  BigIdeaStrategicFoundationEditor,
  BigIdeaAudienceEditor,
  BigIdeaApplicationGuideEditor,
  BigIdeaVisualDirectionEditor,
} from "./big-idea-editors";
import {
  useBigIdea,
  useBriefUnderstanding,
  useGenerateBigIdeaMutation,
  useRegenerateBigIdeaSectionMutation,
  useExportBigIdeaMutation,
  usePlanningDashboardSnapshotByEvent,
  useCreateBigIdeaReviewLinkMutation,
  useBigIdeaReviewStatus,
  useObjectives,
} from "../../hooks/use-corporate-plan";
import type { ClientContact } from "../../types/corporate-planning";
import { useEventAuthorization } from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";

// ---- shared primitives ----

function SectionLabel({ children }: { readonly children: React.ReactNode }) {
  return (
    <div className="text-xs font-medium tracking-widest uppercase text-ink-4 mb-1.5">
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
    <p className={`text-sm leading-relaxed text-ink-2 m-0 ${className ?? ""}`}>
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
    <div className="grid grid-cols-1 gap-1.5 border-t border-rule py-3 first:border-t-0 sm:grid-cols-3 sm:gap-4">
      <span className="pt-0.5 text-xs font-medium uppercase tracking-widest text-ink-4 sm:col-span-1">
        {label}
      </span>
      <span className="text-sm leading-normal text-ink-2 sm:col-span-2">
        {text}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { readonly status: BigIdeaStatus | null }) {
  if (!status) return null;
  const map: Record<BigIdeaStatus, { label: string; cls: string }> = {
    GENERATED: { label: "Generated", cls: "bg-accent-tint text-accent" },
    UNDER_REVIEW: {
      label: "Under Review",
      cls: "bg-warn-tint text-warn",
    },
    APPROVED: {
      label: "Approved",
      cls: "bg-ok-tint text-ok",
    },
    CHANGES_REQUESTED: {
      label: "Changes Requested",
      cls: "bg-warn-tint text-warn",
    },
  };
  const { label, cls } = map[status] ?? {
    label: status,
    cls: "bg-paper-3 text-ink-3",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${cls}`}
    >
      {label}
    </span>
  );
}

function BigIdeaReviewPanel({
  planId,
  bigIdeaStatus,
  clientContacts,
  eventId,
  readOnly = false,
}: {
  readonly planId?: string;
  readonly bigIdeaStatus: BigIdeaStatus | null;
  readonly clientContacts?: ReadonlyArray<ClientContact>;
  readonly eventId?: string;
  readonly readOnly?: boolean;
}) {
  const reviewQuery = useBigIdeaReviewStatus(planId);
  const createReviewMutation = useCreateBigIdeaReviewLinkMutation(planId);
  const review = reviewQuery.data;
  const contacts = clientContacts ?? [];
  const pendingRecipients =
    review?.recipients.filter(
      (recipient) => recipient.status === "PENDING" && !recipient.expired,
    ) ?? [];
  const changeRequests =
    review?.recipients.filter(
      (recipient) => recipient.status === "CHANGES_REQUESTED",
    ) ?? [];

  if (readOnly || bigIdeaStatus === "APPROVED") {
    return (
      <div className="space-y-2">
        <InlineNotice
          icon={<Icon name="CheckCircle2" size={14} />}
          title={readOnly ? "Concept approved and locked" : "Big Idea approved"}
          tone="ok"
        >
          {readOnly
            ? "This Big Idea is part of the signed baseline."
            : 'The "Event vision approved" readiness check is satisfied.'}
        </InlineNotice>
        {!readOnly ? (
          <p className="text-xs text-ink-4 m-0">
            To revise, regenerate any section above. This will start a new
            revision cycle for re-approval.
          </p>
        ) : null}
      </div>
    );
  }

  if (reviewQuery.isLoading) {
    return (
      <div className="px-4 py-3 rounded-lg border border-rule text-xs text-ink-4">
        Loading review status...
      </div>
    );
  }

  if (pendingRecipients.length > 0 && changeRequests.length === 0) {
    return (
      <InlineNotice
        icon={<Icon name="Clock" size={14} />}
        title="Awaiting client review"
        tone="warn"
      >
        {`Sent to ${formatRecipientNames(pendingRecipients)}.`}
      </InlineNotice>
    );
  }

  return (
    <div className="space-y-3">
      {changeRequests.length > 0 ? (
        <InlineNotice
          icon={<Icon name="AlertTriangle" size={14} />}
          title="Client changes requested"
          tone="warn"
        >
          <div className="mt-2 space-y-2">
            {changeRequests.map((recipient) => (
              <div key={recipient.clientEmail ?? recipient.clientName}>
                <div className="text-xs font-medium text-ink">
                  {recipient.clientName || recipient.clientEmail}
                </div>
                {recipient.clientComment ? (
                  <p className="text-xs leading-normal text-ink-3 m-0 mt-0.5">
                    {recipient.clientComment}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </InlineNotice>
      ) : null}

      {/*
        Sending the Big Idea for client approval is a major request lifecycle,
        so it runs through the same guided journey as the Brief Understanding
        rather than an inline recipient picker. The flow owns recipient
        selection, the add-a-contact detour, confirmation and the terminal
        acknowledgement — including the explanatory copy — so the trigger
        stands alone here rather than repeating it as a panel title.
        See ShareForReviewFlow for the step contract.
      */}
      <div className="flex justify-end">
        <ShareForReviewFlow
          clientContacts={contacts}
          disabled={!planId}
          eventId={eventId}
          isSending={createReviewMutation.isPending}
          onSend={(emails) => createReviewMutation.mutateAsync([...emails])}
          subjectDescription="Share the Big Idea with the client stakeholders responsible for approving the creative direction."
          subjectNoun="Big Idea"
          triggerLabel={
            changeRequests.length > 0
              ? "Re-send for client approval"
              : "Share with client for approval"
          }
        />
      </div>
    </div>
  );
}

function formatRecipientNames(
  recipients: readonly {
    clientName: string | null;
    clientEmail: string | null;
  }[],
): string {
  return recipients
    .map((recipient) => recipient.clientName || recipient.clientEmail)
    .filter(Boolean)
    .join(", ");
}

// ---- expandable section wrapper ----

/**
 * A toggleable accordion panel used to group one part of the Big Idea (e.g.
 * "Audience", "Visual Direction") under a clickable header. When a
 * `sectionKey` and `planId` are supplied and the section isn't read-only, it
 * also renders a "Regenerate section" action that re-runs the AI generation
 * for just that part of the blueprint, without touching the rest.
 */
function CollapsibleSection({
  title,
  sectionKey,
  children,
  planId,
  regenerationDisabled = false,
  readOnly = false,
  defaultOpen = false,
}: {
  readonly title: string;
  readonly sectionKey?: string;
  readonly children: React.ReactNode;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
  readonly defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const regenMutation = useRegenerateBigIdeaSectionMutation(planId);
  const isPending = regenMutation.isPending;
  const isError = regenMutation.isError;

  return (
    <div className="border-t border-rule">
      {/* header row */}
      <MainButton
        type="button"
        onClick={() => setOpen((v) => !v)}
        variant="ghost"
        className="flex w-full items-center justify-between rounded-none px-4 py-3.5 text-left font-normal normal-case tracking-normal shadow-none hover:bg-paper-2 sm:px-6"
      >
        <span className="text-xs font-medium tracking-widest uppercase text-ink-4">
          {title}
        </span>
        <Icon
          name={open ? "ChevronUp" : "ChevronRight"}
          size={14}
          className="text-ink-4"
        />
      </MainButton>

      {/* body */}
      {open && (
        <div
          className={`px-4 pb-5 sm:px-6 ${isPending ? "opacity-50 pointer-events-none" : ""}`}
        >
          {children}
          {sectionKey && planId && !readOnly && (
            <div className="mt-4 pt-3.5 border-t border-rule">
              <MainButton
                type="button"
                variant="ghost"
                size="sm"
                isDisabled={isPending || regenerationDisabled}
                onClick={() => regenMutation.mutate(sectionKey)}
                className={[
                  "rounded-md text-xs font-medium shadow-none",
                  isPending || regenerationDisabled
                    ? "text-ink-4 cursor-not-allowed"
                    : isError
                      ? "text-danger hover:bg-danger/8"
                      : "text-ink-4 hover:text-ink hover:bg-paper-3",
                ].join(" ")}
              >
                {isPending ? (
                  <span className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                ) : isError ? (
                  <Icon name="AlertTriangle" size={12} />
                ) : (
                  <Icon name="RefreshCw" size={12} />
                )}
                {isPending
                  ? "Regenerating…"
                  : isError
                    ? "Failed — retry"
                    : "Regenerate section"}
              </MainButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- executive summary ----

function ExecutiveSummaryCard({
  bigIdea,
  planId,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly readOnly?: boolean;
}) {
  return (
    <>
      {/* Dark header – business objective + big idea */}
      <div className="bg-inverse-surface px-4 pb-5 pt-5 text-inverse-ink sm:px-6 sm:pt-6">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="text-xs font-medium tracking-widest uppercase text-inverse-muted">
            Business Objective
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={bigIdea.status} />
            {bigIdea.version != null && (
              <span className="text-xs text-inverse-muted">
                v{bigIdea.version}
              </span>
            )}
          </div>
        </div>
        <p className="m-0 text-sm leading-relaxed text-inverse-muted sm:text-sm">
          {bigIdea.businessObjective}
        </p>

        {bigIdea.singleMindedProposition && (
          <div className="mt-4 mb-1">
            <div className="text-xs font-medium tracking-widest uppercase text-inverse-muted mb-1.5">
              Strategic Proposition
            </div>
            <p className="text-sm leading-normal text-inverse-muted/80 italic m-0">
              {bigIdea.singleMindedProposition}
            </p>
          </div>
        )}

        <div className="mt-5 mb-1 text-xs font-medium tracking-widest uppercase text-inverse-muted">
          The Big Idea
        </div>
        <p className="m-0 text-balance text-lg leading-snug text-inverse-ink sm:text-xl sm:leading-snug">
          {bigIdea.bigIdea}
        </p>
      </div>

      {/* Theme / tagline / rationale */}
      <div className="border-t border-rule bg-eo-card px-4 py-5 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-8">
          <div className="min-w-0">
            <SectionLabel>Theme</SectionLabel>
            <div className="break-words text-xl font-medium leading-tight tracking-tight text-ink sm:text-2xl">
              {bigIdea.theme}
            </div>
            <div className="text-xs text-accent mt-1 font-medium italic">
              {bigIdea.tagline}
            </div>
            {bigIdea.keyMessage && (
              <div className="mt-3 max-w-xl text-xs leading-normal text-ink-3 md:max-w-60">
                {bigIdea.keyMessage}
              </div>
            )}
          </div>
          <div className="border-t border-rule pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
            <SectionLabel>Rationale</SectionLabel>
            <BodyText>{bigIdea.rationale}</BodyText>
          </div>
        </div>
      </div>
      {planId && !readOnly ? (
        <div className="border-t border-rule px-4 py-4 sm:px-6">
          <BigIdeaSummaryEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </>
  );
}

// ---- strategic foundation ----

function StrategicFoundationSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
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
      readOnly={readOnly}
    >
      <div className="mt-1">
        <FieldRow label="Business Context" text={bigIdea.businessContext} />
        <FieldRow label="Strategic Priority" text={bigIdea.strategicPriority} />
        <FieldRow label="Strategic Tension" text={bigIdea.strategicTension} />
        <FieldRow label="Audience Insight" text={bigIdea.audienceInsight} />
        {bigIdea.organizationalRelevance && (
          <FieldRow
            label="Org Relevance"
            text={bigIdea.organizationalRelevance}
          />
        )}
        {bigIdea.distinctiveness && (
          <FieldRow label="Distinctiveness" text={bigIdea.distinctiveness} />
        )}
      </div>
      {planId && !readOnly ? (
        <div className="mt-4 border-t border-rule pt-4">
          <BigIdeaStrategicFoundationEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- audience section ----

function AudienceSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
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
      readOnly={readOnly}
    >
      <div className="mt-1">
        <FieldRow label="Primary Audience" text={bigIdea.primaryAudience} />
        <FieldRow label="Current State" text={bigIdea.currentAudienceState} />
        <FieldRow label="Desired State" text={bigIdea.desiredAudienceState} />
      </div>
      {t && (
        <div className="mt-4">
          <SectionLabel>Audience Transformation</SectionLabel>
          <div className="overflow-hidden rounded-lg border border-rule">
            <div className="hidden grid-cols-3 bg-paper-2 px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-ink-4 sm:grid">
              <span>Dimension</span>
              <span>Before</span>
              <span>After</span>
            </div>
            {[
              { dim: "Think", before: t.thinkBefore, after: t.thinkAfter },
              { dim: "Feel", before: t.feelBefore, after: t.feelAfter },
              { dim: "Do", before: t.doBefore, after: t.doAfter },
            ]
              .filter((r) => r.before || r.after)
              .map((row) => (
                <div
                  key={row.dim}
                  className="grid grid-cols-1 gap-2 border-t border-rule px-3 py-3 text-xs leading-normal first:border-t-0 sm:grid-cols-3 sm:gap-3 sm:px-4 sm:first:border-t"
                >
                  <span className="font-medium text-ink-3 text-xs uppercase tracking-wider pt-0.5">
                    {row.dim}
                  </span>
                  <span className="text-ink-3">
                    <span className="mb-0.5 block text-xs font-medium uppercase tracking-widest text-ink-5 sm:hidden">
                      Before
                    </span>
                    {row.before ?? "—"}
                  </span>
                  <span className="text-ink-2">
                    <span className="mb-0.5 block text-xs font-medium uppercase tracking-widest text-ink-5 sm:hidden">
                      After
                    </span>
                    {row.after ?? "—"}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
      {planId && !readOnly ? (
        <div className="mt-4 border-t border-rule pt-4">
          <BigIdeaAudienceEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- experience principles ----

function PrincipleCard({
  principle,
}: {
  readonly principle: EventBigIdeaExperiencePrinciple;
}) {
  return (
    <div className="rounded-lg border border-rule p-4 flex flex-col gap-1.5">
      <div className="text-xs font-semibold text-ink">{principle.title}</div>
      {principle.description && (
        <p className="text-xs leading-normal text-ink-3 m-0">
          {principle.description}
        </p>
      )}
      {principle.planningImplication && (
        <div className="mt-1 flex items-start gap-1.5">
          <Icon
            name="ChevronRight"
            size={11}
            className="text-accent mt-0.5 shrink-0"
          />
          <span className="text-xs text-accent">
            {principle.planningImplication}
          </span>
        </div>
      )}
    </div>
  );
}

function ExperiencePrinciplesSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  if (!bigIdea.experiencePrinciples?.length) return null;

  return (
    <CollapsibleSection
      title="Experience Principles"
      sectionKey="experience-principles"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className="mt-2 grid gap-2.5">
        {bigIdea.experiencePrinciples.map((p) => (
          <PrincipleCard key={p.title} principle={p} />
        ))}
      </div>
    </CollapsibleSection>
  );
}

// ---- application guide ----

type ApplicationCategory = {
  readonly label: string;
  readonly key: keyof NonNullable<EventBigIdea["applicationGuide"]>;
};

const APP_CATEGORIES: readonly ApplicationCategory[] = [
  { label: "Pre-event Communication", key: "preEventCommunication" },
  { label: "Arrival Moment", key: "arrivalMoment" },
  { label: "Opening Keynote", key: "openingKeynote" },
  { label: "Leadership Content", key: "leadershipContent" },
  { label: "Agenda Flow", key: "agenda" },
  { label: "Workshops", key: "workshops" },
  { label: "Networking", key: "networking" },
  { label: "Client Commitment", key: "clientCommitment" },
  { label: "Awards", key: "awards" },
  { label: "Visual Design", key: "visualDesign" },
  { label: "Closing Moment", key: "closingMoment" },
  { label: "Post-event Activation", key: "postEvent" },
];

function ApplicationGuideSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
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
      readOnly={readOnly}
    >
      <div className="mt-1">
        {populated.map((c) => (
          <FieldRow key={c.key} label={c.label} text={guide[c.key] as string} />
        ))}
      </div>
      {planId && !readOnly ? (
        <div className="mt-4 border-t border-rule pt-4">
          <BigIdeaApplicationGuideEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- visual direction ----

function TagList({
  items,
  className,
}: {
  readonly items: readonly string[];
  readonly className?: string;
}) {
  if (!items?.length) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className ?? ""}`}>
      {items.map((item) => (
        <span
          key={item}
          className="inline-flex items-center px-2 py-0.5 rounded-md bg-paper-3 text-xs text-ink-2"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function AvoidTag({ text }: { readonly text: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-danger/8 text-xs text-danger">
      <Icon name="X" size={10} />
      {text}
    </span>
  );
}

function VisualDirectionSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly regenerationDisabled?: boolean;
  readonly readOnly?: boolean;
}) {
  const vd = bigIdea.visualDirection;
  if (!vd) return null;

  return (
    <CollapsibleSection
      title="Visual & Verbal Direction"
      sectionKey="visual-direction"
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className="mt-1">
        <FieldRow label="Tone of Voice" text={vd.toneOfVoice} />
        <FieldRow label="Stage Direction" text={vd.stageDirection} />
        <FieldRow label="Brand Guardrails" text={vd.brandGuardrails} />
        {vd.keyWords?.length > 0 && (
          <div className="py-3 border-t border-rule first:border-t-0">
            <span className="block text-xs font-medium tracking-widest uppercase text-ink-4 mb-2">
              Key Words
            </span>
            <TagList items={vd.keyWords} />
          </div>
        )}
        {vd.visualMetaphors?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-xs font-medium tracking-widest uppercase text-ink-4 mb-2">
              Visual Metaphors
            </span>
            <TagList items={vd.visualMetaphors} />
          </div>
        )}
        {vd.thingsToAvoid?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-xs font-medium tracking-widest uppercase text-ink-4 mb-2">
              Things to Avoid
            </span>
            <div className="flex flex-wrap gap-1.5">
              {vd.thingsToAvoid.map((item) => (
                <AvoidTag key={item} text={item} />
              ))}
            </div>
          </div>
        )}
      </div>
      {planId && !readOnly ? (
        <div className="mt-4 border-t border-rule pt-4">
          <BigIdeaVisualDirectionEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

// ---- ai metadata ----

function AiMetadataSection({ bigIdea }: { readonly bigIdea: EventBigIdea }) {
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
              <span className="text-xs font-medium tracking-widest uppercase text-ink-4">
                Confidence
              </span>
              <span className="text-xs font-medium text-ink-2">
                {meta.confidenceScore}%
              </span>
            </div>
            <div className="h-1.5 bg-paper-3 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all"
                style={{ width: `${meta.confidenceScore}%` }}
              />
            </div>
          </div>
        )}
        {meta.assumptions?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-xs font-medium tracking-widest uppercase text-ink-4 mb-2">
              Assumptions
            </span>
            <ul className="space-y-1">
              {meta.assumptions.map((a) => (
                <li
                  key={a}
                  className="flex gap-2 text-xs text-ink-3 leading-normal"
                >
                  <span className="text-accent mt-0.5 shrink-0">·</span>
                  {a}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.warnings?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="mb-2 block text-xs font-medium uppercase tracking-widest text-warn">
              Warnings
            </span>
            <ul className="space-y-1">
              {meta.warnings.map((w) => (
                <li
                  key={w}
                  className="flex gap-2 text-xs leading-normal text-warn"
                >
                  <Icon
                    name="AlertTriangle"
                    size={13}
                    className="shrink-0 mt-0.5"
                  />
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.missingInputs?.length > 0 && (
          <div className="py-3 border-t border-rule">
            <span className="block text-xs font-medium tracking-widest uppercase text-ink-4 mb-2">
              Missing Inputs
            </span>
            <ul className="space-y-1">
              {meta.missingInputs.map((m) => (
                <li
                  key={m}
                  className="flex gap-2 text-xs text-ink-3 leading-normal"
                >
                  <Icon
                    name="InfoCircle"
                    size={13}
                    className="text-ink-4 shrink-0 mt-0.5"
                  />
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
  readOnly = false,
  onRegenerate,
  isRegenerating,
  onExport,
  isExporting,
  className,
  actions,
}: {
  readonly bigIdea: EventBigIdea;
  readonly planId?: string;
  readonly readOnly?: boolean;
  readonly onRegenerate?: () => void;
  readonly isRegenerating?: boolean;
  readonly onExport?: (format: "pdf" | "docx") => void;
  readonly isExporting?: boolean;
  readonly className?: string;
  /**
   * Actions rendered in the card's own header bar. They belong to the document
   * rather than the page, so anchoring them here keeps them attached to what
   * they act on instead of floating in the gap between cards.
   */
  readonly actions?: React.ReactNode;
}) {
  const regenerationDisabled = readOnly;

  return (
    <div className={cn("mt-4 sm:mt-5", className)}>
      {/*
        The toolbar sits above the bordered surface rather than inside it, so
        it needs neither a dividing rule nor inset padding — it aligns to the
        card's outer edge and the card below carries all the chrome.
      */}
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 pb-3">{actions}</div>
      ) : null}
      <div className="overflow-hidden rounded-xl border border-rule">
      <ExecutiveSummaryCard
        bigIdea={bigIdea}
        planId={planId}
        readOnly={readOnly}
      />
      <StrategicFoundationSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
        readOnly={readOnly}
      />
      <AudienceSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
        readOnly={readOnly}
      />
      <ExperiencePrinciplesSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
        readOnly={readOnly}
      />
      <ApplicationGuideSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
        readOnly={readOnly}
      />
      <VisualDirectionSection
        bigIdea={bigIdea}
        planId={planId}
        regenerationDisabled={regenerationDisabled}
        readOnly={readOnly}
      />
      <AiMetadataSection bigIdea={bigIdea} />
      {onRegenerate || onExport ? (
        <div className="flex flex-col gap-2 border-t border-rule bg-paper-2 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          {onRegenerate && !readOnly ? (
            <MainButton
              type="button"
              variant="ghost"
              isDisabled={!planId || isRegenerating}
              onClick={onRegenerate}
              className="min-h-10 w-full rounded-md text-xs font-medium text-ink-4 shadow-none hover:bg-paper-3 hover:text-ink sm:min-h-0 sm:w-auto"
            >
              {isRegenerating ? (
                <span className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
              ) : (
                <Icon name="RefreshCw" size={12} />
              )}
              {isRegenerating ? "Regenerating…" : "Regenerate"}
            </MainButton>
          ) : null}
          {onExport ? (
            <>
              <div className="hidden flex-1 sm:block" />
              <MainButton
                type="button"
                variant="ghost"
                isDisabled={isExporting}
                onClick={() => onExport("pdf")}
                className="min-h-10 w-full rounded-md text-xs font-medium text-ink-4 shadow-none hover:bg-paper-3 hover:text-ink sm:min-h-0 sm:w-auto"
              >
                {isExporting ? (
                  <span className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Icon name="Download" size={12} />
                )}
                Export PDF
              </MainButton>
              <MainButton
                type="button"
                variant="ghost"
                isDisabled={isExporting}
                onClick={() => onExport("docx")}
                className="min-h-10 w-full rounded-md text-xs font-medium text-ink-4 shadow-none hover:bg-paper-3 hover:text-ink sm:min-h-0 sm:w-auto"
                icon={<Icon name="FileText" size={12} />}
                isLeftIconVisible
              >
                Export DOCX
              </MainButton>
            </>
          ) : null}
        </div>
      ) : null}
      </div>
    </div>
  );
}

/**
 * Presents the Direction checkpoint and keeps generation behind its real
 * prerequisites: a confirmed Brief Understanding and at least one objective.
 */
interface BigIdeaSectionProperties {
  /**
   * Renders ONLY the Big Idea's primary actions (regenerate, export, share for
   * approval), so a page can host them in its own header instead of at the
   * foot of the blueprint. The section is mounted twice in that case — once
   * here for the actions and once for the document — which is safe because all
   * of its state comes from shared queries rather than local component state.
   */
  readonly actionsOnly?: boolean;
}

export function BigIdeaSection({
  actionsOnly = false,
}: BigIdeaSectionProperties = {}) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;
  const authorization = useEventAuthorization(eventId);
  const canEditConcept = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "EDIT_CONCEPT",
  );
  const readOnly = conceptLocked || !canEditConcept;

  const bigIdeaQuery = useBigIdea(planId);
  const understandingQuery = useBriefUnderstanding(planId);
  const objectivesQuery = useObjectives(planId);
  const generateMutation = useGenerateBigIdeaMutation(planId);
  const exportMutation = useExportBigIdeaMutation(planId);

  const bigIdea = bigIdeaQuery.data;
  const isLoading = bigIdeaQuery.isLoading;
  const isGenerating = generateMutation.isPending;
  const understandingConfirmed =
    understandingQuery.data?.status === "CONFIRMED";
  const hasObjectives = (objectivesQuery.data?.length ?? 0) > 0;

  /** Starts Big Idea generation only after the visible prerequisite checks pass. */
  function handleGenerate() {
    generateMutation.mutate(undefined, {
      onSuccess: () => feedback.success("Big Idea generated"),
      onError: (mutationError) =>
        feedback.error(
          mutationError,
          "Failed to generate the Big Idea. Check AI configuration.",
        ),
    });
  }

  /** Exports the approved or in-progress Big Idea in the format the planner chose. */
  async function handleExport(format: "pdf" | "docx") {
    try {
      const blob = await exportMutation.mutateAsync(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `big-idea.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      feedback.success(`Big Idea exported as ${format.toUpperCase()}`);
    } catch (exportError) {
      feedback.error(exportError, "Export failed. Please try again.");
    }
  }

  if (isLoading) {
    return (
      <div className="h-10 flex items-center">
        <span className="text-xs text-ink-4">Loading…</span>
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div className="mt-4 rounded-xl border border-rule bg-eo-card px-4 py-7 text-center sm:px-6 sm:py-8">
        <div className="inline-flex items-center gap-2 text-ink-4 text-sm">
          <span className="inline-block w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          Crafting your Big Idea…
        </div>
        <p className="text-xs text-ink-5 mt-2 m-0">
          The strategy engine is analysing your brief. This takes 15–45 seconds.
        </p>
      </div>
    );
  }

  const hasBlueprintContent = !!(
    bigIdea?.bigIdea ||
    bigIdea?.businessObjective ||
    bigIdea?.theme
  );
  const hasStaleBlueprintAttempt = bigIdea != null && !hasBlueprintContent;

  if (!bigIdea || !hasBlueprintContent) {
    const blocked = readOnly || !understandingConfirmed || !hasObjectives;

    return (
      <div className="mt-4 flex flex-col gap-3">
        <div
          className={`rounded-lg border px-7 py-8 text-center ${
            blocked || hasStaleBlueprintAttempt
              ? "border-warn bg-warn-tint"
              : "border-rule bg-card"
          }`}
        >
          <div
            className={`mx-auto mb-3.5 grid size-11 shrink-0 place-items-center rounded-full ${
              hasStaleBlueprintAttempt
                ? "bg-card text-warn"
                : "bg-accent-tint text-accent"
            }`}
          >
            <Icon
              name={hasStaleBlueprintAttempt ? "AlertTriangle" : "LucideSparkles"}
              size={20}
            />
          </div>
          <h2 className="text-xl font-semibold text-ink">
            {hasStaleBlueprintAttempt
              ? "Generation incomplete — regenerate to try again"
              : "Generate the Big Idea"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-4">
            {hasStaleBlueprintAttempt
              ? "A previous generation attempt completed but returned no content. This usually indicates a transient AI response issue. Regenerate to try again — your event brief data is intact."
              : "The central strategic concept that connects your objectives to every element of the event — from opening keynote to post-event activation."}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <MainButton
              className="w-full justify-center sm:w-auto"
              type="button"
              variant="primary"
              size="sm"
              icon={<Icon name="LucideSparkles" size={14} />}
              isLeftIconVisible
              isDisabled={!planId || blocked}
              onClick={handleGenerate}
            >
              {hasStaleBlueprintAttempt
                ? "Regenerate"
                : "Generate the Big Idea"}
            </MainButton>
          </div>
          {conceptLocked ? (
            <p className="mt-3.5 text-xs text-warn">
              Concept is approved and locked. Reopen Concept Approval before
              changing the Big Idea.
            </p>
          ) : !canEditConcept ? (
            <p className="mt-3.5 text-xs text-warn">
              You have read-only access to the Big Idea. Concept governance must make changes.
            </p>
          ) : !understandingConfirmed ? (
            <p className="mt-3.5 text-xs text-warn">
              Needs the Brief Understanding confirmed first —{" "}
              <Link
                className="underline"
                href={`/events/${eventId}/concept/brief#brief-understanding`}
              >
                review it here
              </Link>
              .
            </p>
          ) : !hasObjectives ? (
            <p className="mt-3.5 text-xs text-warn">
              Add at least one planning objective first —{" "}
              <Link
                className="underline"
                href={`/events/${eventId}/concept/big-idea#objectives`}
              >
                add one now
              </Link>
              .
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  /*
   * The blueprint's own actions — regenerate, export, and the client approval
   * CTA — collected so the page can host them in its header. They were
   * previously stranded at the foot of a long document, which meant scrolling
   * past every section to reach the primary action of the view.
   */
  /*
   * The blueprint's actions, sat above the document rather than at its foot.
   * Regenerate and the approval CTA stay visible because they are the two
   * things a planner comes here to do; the exports collapse into a quiet
   * overflow menu, matching BriefUnderstandingMenu on the UOB — four
   * side-by-side buttons crowded the row and gave file downloads the same
   * weight as sending for approval.
   */
  const documentActions = (
    <>
      {/*
        The approval CTA leads the row, with the document's own maintenance
        actions trailing on the right. Reading order puts the thing the planner
        came to do first, rather than making them scan past regenerate/export
        to find it.
      */}
      <BigIdeaReviewPanel
        bigIdeaStatus={bigIdea.status}
        clientContacts={snapshotQuery.data?.overview.clientContacts}
        eventId={eventId}
        planId={planId}
        readOnly={readOnly}
      />
      <span className="flex flex-wrap items-center gap-2 sm:ml-auto">
      {!readOnly ? (
        <MainButton
          isDisabled={isGenerating}
          onClick={handleGenerate}
          size="default"
          type="button"
          variant="outline"
        >
          <Icon
            className={cn("mr-1.5", isGenerating && "animate-spin")}
            name={isGenerating ? "Loader2" : "RefreshCw"}
            size={15}
          />
          {isGenerating ? "Regenerating…" : "Regenerate"}
        </MainButton>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <MainButton
            ariaLabel="Download"
            className="size-9"
            isDisabled={exportMutation.isPending}
            size="icon"
            title="Download"
            type="button"
            variant="outline"
          >
            <Icon name="MoreHorizontal" provider="lucide" size={16} />
          </MainButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => handleExport("pdf")}>
            <Icon name="Download" provider="lucide" size={14} />
            Download as PDF
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handleExport("docx")}>
            <Icon name="Download" provider="lucide" size={14} />
            Download as DOCX
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      </span>
    </>
  );

  if (actionsOnly) return documentActions;

  return (
    <div className="flex flex-col gap-3">
      {/*
        Actions live in the blueprint's own header bar rather than a free
        floating row between cards — a toolbar belongs on the surface it acts
        on, and the gap between two siblings belongs to neither.
      */}
      <BigIdeaBlueprintCard
        actions={documentActions}
        bigIdea={bigIdea}
        planId={planId}
        readOnly={readOnly}
      />
    </div>
  );
}

// ---- full-screen blueprint modal ----

function BigIdeaModal({
  open,
  onOpenChange,
  bigIdea,
  planId,
  clientContacts,
  eventId,
  readOnly,
  onGenerate,
  isGenerating,
  onExport,
  isExporting,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly bigIdea: EventBigIdea;
  readonly planId: string | undefined;
  readonly clientContacts?: ReadonlyArray<ClientContact>;
  readonly eventId?: string;
  readonly readOnly: boolean;
  readonly onGenerate: () => void;
  readonly isGenerating: boolean;
  readonly onExport: (format: "pdf" | "docx") => void;
  readonly isExporting: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* blur backdrop — purely visual */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-md pointer-events-none" />
      {/* click-to-close layer + panel centering */}
      <div
        className="absolute inset-0 flex items-start justify-center overflow-y-auto p-4 sm:p-6 lg:p-10"
        onClick={() => onOpenChange(false)}
      >
        {/* panel — scrolls natively; no Radix scroll-lock interference */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Big Idea"
          className="hide-scrollbar relative max-h-full w-full overflow-y-auto rounded-2xl border border-rule bg-paper pb-6 sm:max-w-4xl sm:pb-8"
          onClick={(e) => e.stopPropagation()}
        >
          {/* sticky header — sticks inside the panel's own scroll container */}
          <div className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b border-rule bg-paper px-4 py-3 sm:gap-3 sm:rounded-t-2xl sm:px-6 sm:py-4">
            <Icon
              name="LucideSparkles"
              size={14}
              className="text-accent shrink-0"
            />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
              The Big Idea
            </span>
            <div className="hidden sm:block">
              <StatusBadge status={bigIdea.status} />
            </div>
            <div className="flex items-center gap-2">
              <MainButton
                type="button"
                variant="ghost"
                size="icon"
                isIconOnly
                ariaLabel="Close"
                icon={<Icon name="X" size={15} />}
                onClick={() => onOpenChange(false)}
                className="rounded-md p-1.5 text-ink-4 shadow-none hover:bg-paper-3 hover:text-ink"
              />
            </div>
          </div>

          <BigIdeaBlueprintCard
            className="mt-0 rounded-none border-x-0 border-t-0 sm:mx-5 sm:mt-5 sm:rounded-xl sm:border"
            bigIdea={bigIdea}
            planId={planId}
            readOnly={readOnly}
            onRegenerate={onGenerate}
            isRegenerating={isGenerating}
            onExport={onExport}
            isExporting={isExporting}
          />
          <div className="px-4 pt-4 sm:px-5">
            <BigIdeaReviewPanel
              planId={planId}
              bigIdeaStatus={bigIdea.status}
              clientContacts={clientContacts}
              eventId={eventId}
              readOnly={readOnly}
            />
          </div>

        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---- sidebar entry card ----

export function BigIdeaSidebarCard() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;

  const bigIdeaQuery = useBigIdea(planId);
  const understandingQuery = useBriefUnderstanding(planId);
  const objectivesQuery = useObjectives(planId);
  const generateMutation = useGenerateBigIdeaMutation(planId);
  const exportMutation = useExportBigIdeaMutation(planId);
  const [modalOpen, setModalOpen] = useState(false);

  const bigIdea = bigIdeaQuery.data;
  const isLoading = bigIdeaQuery.isLoading;
  const isGenerating = generateMutation.isPending;
  const understandingConfirmed =
    understandingQuery.data?.status === "CONFIRMED";
  const hasObjectives = (objectivesQuery.data?.length ?? 0) > 0;
  const hasBlueprintContent = !!(
    bigIdea?.bigIdea ||
    bigIdea?.businessObjective ||
    bigIdea?.theme
  );

  function handleGenerate() {
    generateMutation.mutate(undefined, {
      onSuccess: () => feedback.success("Big Idea generated"),
      onError: (mutationError) =>
        feedback.error(
          mutationError,
          "Failed to generate. Check AI configuration.",
        ),
    });
  }

  async function handleExport(format: "pdf" | "docx") {
    try {
      const blob = await exportMutation.mutateAsync(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `big-idea.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      feedback.success(`Big Idea exported as ${format.toUpperCase()}`);
    } catch (exportError) {
      feedback.error(exportError, "Export failed. Please try again.");
    }
  }

  return (
    <>
      <div className="bg-inverse-surface border border-inverse-muted/20 rounded-lg overflow-hidden">
        {/* header row */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-inverse-muted/20">
          <div className="flex items-center gap-2">
            <Icon name="LucideSparkles" size={13} className="text-accent" />
            <span className="text-xs font-semibold text-inverse-ink tracking-wider">
              The Big Idea
            </span>
          </div>
          {bigIdea && hasBlueprintContent ? (
            <StatusBadge status={bigIdea.status} />
          ) : null}
        </div>

        {/* body */}
        {isLoading ? (
          <div className="px-4 py-3 text-xs text-inverse-muted">Loading…</div>
        ) : isGenerating ? (
          <div className="px-4 py-3 flex items-center gap-2 text-xs text-inverse-muted">
            <span className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            Generating…
          </div>
        ) : bigIdea && hasBlueprintContent ? (
          <div className="px-4 py-3.5">
            <p className="text-sm leading-snug text-inverse-ink mb-3 line-clamp-3">
              {bigIdea.bigIdea}
            </p>
            <MainButton
              type="button"
              onClick={() => setModalOpen(true)}
              className="w-full justify-center rounded-md bg-accent py-1.5 text-xs font-medium text-white shadow-none hover:bg-accent/85"
            >
              View Big Idea
            </MainButton>
          </div>
        ) : (
          <div className="px-4 py-3.5">
            <p className="text-xs text-inverse-muted leading-normal mb-3">
              Generate the strategic concept for this event.
            </p>
            <MainButton
              type="button"
              variant="primary"
              size="sm"
              className="w-full justify-center"
              icon={<Icon name="LucideSparkles" size={13} />}
              isLeftIconVisible
              isDisabled={
                !planId || conceptLocked || !understandingConfirmed || !hasObjectives
              }
              onClick={handleGenerate}
            >
              Generate Big Idea
            </MainButton>
            {conceptLocked ? (
              <p className="text-xs text-inverse-muted mt-2 m-0">
                Concept is approved and locked.
              </p>
            ) : !understandingConfirmed ? (
              <p className="text-xs text-inverse-muted mt-2 m-0">
                Confirm the Brief Understanding first.
              </p>
            ) : !hasObjectives ? (
              <p className="text-xs text-inverse-muted mt-2 m-0">
                Add a planning objective first.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {bigIdea && hasBlueprintContent ? (
        <BigIdeaModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          bigIdea={bigIdea}
          planId={planId}
          clientContacts={snapshotQuery.data?.overview.clientContacts}
          eventId={eventId}
          readOnly={conceptLocked}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          onExport={handleExport}
          isExporting={exportMutation.isPending}
        />
      ) : null}
    </>
  );
}
