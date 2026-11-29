"use client";

import {
  DocumentOutline,
  type DocumentOutlineItem,
  type DocumentOutlineTone,
} from "@eventorch/ui/components/document-outline";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Progress } from "@eventorch/ui/components/progress";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@eventorch/ui/components/accordion";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useState } from "react";
import type {
  BriefUnderstanding,
  ClientContact,
  CorporateEventNormalization,
} from "../../types/corporate-planning";
import {
  useAcknowledgeAssumption,
  useBriefUnderstandingReviewStatus,
  useConfirmAllUnderstandingChaptersMutation,
  useCreateBriefUnderstandingReviewLinkMutation,
  useDismissContradiction,
} from "../../hooks/use-corporate-plan";
import { useConfirmUnderstandingChapterMutation } from "../../hooks/use-corporate-plan";
import {
  contradictionSummary,
  isBriefDriftContradiction,
  type ContradictionEntry,
} from "./brief-understanding-contradiction";
import type { AssumptionEntry } from "./assumption-review-list";
import {
  ProvenanceChips,
  type ProvenanceBySection,
} from "./brief-understanding-provenance";
import { hasValue } from "./understanding-field-list";
import { SectionUnderstandingCard } from "./section-understanding-card";
import {
  EventIdentityEditor,
  UobObjectivesEditor,
  UobAudienceEditor,
  UobScopeEditor,
} from "./uob-section-editors";
import { AudienceUnderstandingView } from "./audience-understanding-view";
import { StakeholdersUnderstandingView } from "./stakeholders-understanding-view";
import { EventIdentityUnderstandingView } from "./event-identity-understanding-view";
import { ObjectivesUnderstandingView } from "./objectives-understanding-view";
import { UnderstandingActionCard } from "./understanding-action-card";
import { ShareForReviewFlow } from "./share-for-review-flow";

interface BriefUnderstandingDocumentProperties {
  readonly understanding: BriefUnderstanding;
  readonly planId?: string;
  readonly clientContacts?: readonly ClientContact[];
  readonly publicReview?: boolean;
  readonly clarificationQuestionsContent?: React.ReactNode;
  /**
   * Per-section provenance chips (planner view only). The shared component
   * stays portal-safe: the client portal never passes this and no metadata
   * is fetched there.
   */
  readonly provenance?: ProvenanceBySection;
  /**
   * The concept is a client-approved, locked baseline. Renders every editing
   * affordance (section editors, chapter confirm, contradiction/assumption
   * actions) read-only — the backend rejects edits too. Reopen-for-amendment
   * (in the parent view) clears it.
   */
  readonly locked?: boolean;
  /** Event authorization may make an otherwise unlocked concept read-only. */
  readonly readOnly?: boolean;
  /** Planner may review chapters without being able to edit the brief itself. */
  readonly canConfirmChapters?: boolean;
}

interface UnderstandingSection {
  readonly key: keyof CorporateEventNormalization;
  readonly title: string;
  readonly wide?: boolean;
}

interface UnderstandingChapter {
  readonly id: string;
  readonly title: string;
  readonly icon: NonNullable<DocumentOutlineItem["icon"]>;
  readonly sections: readonly UnderstandingSection[];
  readonly singleColumn?: boolean;
}

/**
 * The assumptions/contradictions chapter id — pre-redesign this was a 5th
 * chapter (exported as "Assumptions and open points") with its own "Confirm
 * chapter" button in `chapters` below. It's now the standalone
 * UnderstandingActionCard strip above the chapter list instead, so nothing
 * calls confirmUnderstandingChapter for it anymore; UnderstandingActionCard
 * fires that call itself the instant it goes all-clear (see there).
 */
export const ASSUMPTIONS_CONTRADICTIONS_CHAPTER_ID = "uob-confirmation";

export const UNDERSTANDING_CHAPTER_COUNT = 5;

/*
 * The document's chapter taxonomy. Titles are noun phrases rather than
 * questions because this is a client-facing deliverable: the same headings are
 * rendered in the client review portal and as headings in the exported
 * PDF/DOCX.
 *
 * Keep these in sync with CHAPTERS in the backend's
 * BriefUnderstandingExportService — it duplicates this taxonomy to build the
 * export, and renaming here alone makes the exported document disagree with
 * what the planner and client saw on screen.
 */
const chapters: readonly UnderstandingChapter[] = [
  {
    id: "uob-identity",
    title: "Event overview and objectives",
    icon: "ClipboardText",
    singleColumn: true,
    sections: [
      { key: "eventIdentity", title: "Executive summary" },
      { key: "objectives", title: "Purpose, objectives and success" },
    ],
  },
  {
    id: "uob-audience",
    title: "Audience and experience",
    icon: "People",
    sections: [
      { key: "audience", title: "Audience and desired response", wide: true },
      { key: "stakeholders", title: "Stakeholders and decision makers" },
      {
        key: "brandingAndSignage",
        title: "Experience, brand and creative requirements",
      },
    ],
  },
  {
    id: "uob-requirements",
    title: "Scope and requirements",
    icon: "Briefcase",
    sections: [
      { key: "programme", title: "Format, content and programme" },
      { key: "scope", title: "Scope: what's in and out" },
      { key: "venueAndSpaces", title: "Venue and environment" },
      {
        key: "avProductionAndTechnology",
        title: "Production and technology",
      },
      { key: "communications", title: "Communications" },
      { key: "registration", title: "Registration" },
    ],
  },
  {
    id: "uob-constraints",
    title: "Delivery and constraints",
    icon: "Shield",
    sections: [
      { key: "budget", title: "Budget understanding" },
      {
        key: "complianceAndGovernance",
        title: "Governance and compliance",
      },
      {
        key: "accessibilityAndInclusion",
        title: "Accessibility and inclusion",
      },
      { key: "catering", title: "Hospitality and catering" },
      { key: "accommodation", title: "Accommodation" },
      {
        key: "transportAndLogistics",
        title: "Transport and logistics",
      },
      { key: "sustainability", title: "Sustainability" },
    ],
  },
];

/** Canonical event fields mapped to the understanding section they dispute. */
const EVENT_FIELD_TO_SECTION: Record<string, string> = {
  name: "eventIdentity",
  timezone: "eventIdentity",
  corporateClient: "eventIdentity",
  startDate: "eventIdentity",
  endDate: "eventIdentity",
  description: "objectives",
  attendeeCount: "audience",
  planningBudget: "budget",
  planningCurrency: "budget",
  venueName: "venueAndSpaces",
  venueAddress: "venueAndSpaces",
};

const SECTION_KEYS = new Set<string>(
  chapters.flatMap((chapter) => chapter.sections.map((section) => section.key)),
);

function sectionAnchorId(chapterId: string, sectionKey: string): string {
  return `${chapterId}--${sectionKey}`;
}

function contradictionSectionKey(entry: ContradictionEntry): string | null {
  for (const field of [entry.field1, entry.field2]) {
    if (!field) continue;
    if (field.includes(".")) {
      const prefix = field.slice(0, field.indexOf("."));
      if (SECTION_KEYS.has(prefix)) return prefix;
    }
    const mapped = EVENT_FIELD_TO_SECTION[field];
    if (mapped) return mapped;
  }
  return null;
}

function groupContradictionsBySection(
  contradictions: readonly ContradictionEntry[],
): ReadonlyMap<string, readonly ContradictionEntry[]> {
  const grouped = new Map<string, ContradictionEntry[]>();
  for (const entry of contradictions) {
    const sectionKey = contradictionSectionKey(entry);
    if (!sectionKey) continue;
    const bucket = grouped.get(sectionKey) ?? [];
    bucket.push(entry);
    grouped.set(sectionKey, bucket);
  }
  return grouped;
}

function InlineContradictionChips({
  entries,
}: {
  readonly entries: readonly ContradictionEntry[];
}) {
  return (
    <div className={cn("mb-4 space-y-2")}>
      {entries.map((entry, index) => (
        <div
          className={cn(
            "flex items-start gap-2 border-l-2 border-warning/50 py-1 pl-3",
          )}
          key={index}
        >
          <Icon
            className={cn("mt-0.5 shrink-0 text-warning")}
            name="Danger"
            size={13}
          />
          <span
            className={cn("min-w-0 text-xs leading-relaxed text-foreground")}
          >
            {contradictionSummary(entry)}
          </span>
        </div>
      ))}
    </div>
  );
}

function sectionValue(
  content: CorporateEventNormalization,
  key: keyof CorporateEventNormalization,
): Record<string, unknown> {
  const value = content[key];
  if (Array.isArray(value)) return { items: value };
  if (typeof value === "object" && value !== null) {
    return value as Record<string, unknown>;
  }
  return value === null || value === undefined ? {} : { value };
}

/**
 * A section "counts" toward a chapter's fill total once it has any captured
 * value. There's no canonical schema of every possible field per section
 * today, so this counts populated sections rather than populated fields —
 * a real, honest signal, just coarser than the per-field count a full
 * fields-schema would allow.
 */
function chapterFillCount(
  chapter: UnderstandingChapter,
  content: CorporateEventNormalization,
): { filled: number; total: number } {
  const total = chapter.sections.length;
  const filled = chapter.sections.filter((section) =>
    hasValue(sectionValue(content, section.key)),
  ).length;
  return { filled, total };
}

const EDITABLE_SECTIONS = new Set([
  "eventIdentity",
  "objectives",
  "audience",
  "scope",
]);

function SectionEditor({
  sectionKey,
  planId,
  content,
}: {
  readonly sectionKey: keyof CorporateEventNormalization;
  readonly planId: string;
  readonly content: CorporateEventNormalization;
}) {
  if (sectionKey === "eventIdentity") {
    return (
      <EventIdentityEditor content={content.eventIdentity} planId={planId} />
    );
  }
  if (sectionKey === "objectives") {
    return <UobObjectivesEditor content={content.objectives} planId={planId} />;
  }
  if (sectionKey === "audience") {
    return <UobAudienceEditor content={content.audience} planId={planId} />;
  }
  if (sectionKey === "scope") {
    return <UobScopeEditor content={content.scope} planId={planId} />;
  }
  return null;
}

export function BriefUnderstandingDocument({
  understanding,
  planId,
  publicReview = false,
  clarificationQuestionsContent,
  provenance,
  locked = false,
  readOnly: authorizationReadOnly = false,
  canConfirmChapters = false,
}: BriefUnderstandingDocumentProperties) {
  // A locked (client-approved) concept is read-only, exactly like the public
  // client view — no section editors, chapter confirm, or inline actions.
  const readOnly = publicReview || locked || authorizationReadOnly;
  const canConfirm = !publicReview && !locked && canConfirmChapters;

  // The brief preserves the budget understood and signed off in Concept.
  // Live allocations and expenditure belong to the Coordination budget.
  const budgetSectionValue = sectionValue(understanding.content, "budget");

  const contradictions = (understanding.content.contradictions ??
    []) as readonly ContradictionEntry[];
  const confirmedChapters = new Set(understanding.confirmedChapters ?? []);
  const chapterMutation = useConfirmUnderstandingChapterMutation(
    planId,
    understanding.eventId,
  );
  const dismissContradictionMutation = useDismissContradiction(planId);
  const acknowledgeAssumptionMutation = useAcknowledgeAssumption(planId);
  const hasRemainingBriefDriftContradiction = contradictions.some(
    isBriefDriftContradiction,
  );
  const contradictionsBySection = groupContradictionsBySection(contradictions);

  const chapterTone = (chapter: UnderstandingChapter): DocumentOutlineTone => {
    if (confirmedChapters.has(chapter.id)) return "ok";
    return chapter.sections.some((section) =>
      contradictionsBySection.has(section.key),
    )
      ? "warn"
      : "default";
  };

  const sectionTone = (section: UnderstandingSection): DocumentOutlineTone =>
    contradictionsBySection.has(section.key) ? "warn" : "default";

  const sectionCount = (section: UnderstandingSection): number | undefined =>
    contradictionsBySection.get(section.key)?.length;

  /*
   * Only one chapter stays open at a time, which preserves the document's
   * chapter-by-chapter reading rhythm and stops several long sections from
   * turning the page back into one continuous field wall.
   *
   * This is `Accordion type='single' collapsible`, so the exclusivity is the
   * primitive's own behavior rather than something re-implemented here — the
   * value is simply the open chapter's id, or an empty string when all are
   * closed (Radix's representation of "nothing open" in single mode).
   */
  const [openChapterId, setOpenChapterId] = useState<string>(
    () => chapters[0]?.id ?? "",
  );

  /** Opens an outline target's chapter before the browser scrolls to it. */
  function handleOutlineNavigate(targetId: string) {
    const chapter = chapters.find(
      (candidate) =>
        candidate.id === targetId ||
        candidate.sections.some(
          (section) => sectionAnchorId(candidate.id, section.key) === targetId,
        ),
    );
    if (chapter) setOpenChapterId(chapter.id);
  }

  const outlineItems: readonly DocumentOutlineItem[] = chapters.map(
    (chapter) => ({
      id: chapter.id,
      label: chapter.title,
      icon: chapter.icon,
      tone: chapterTone(chapter),
      count: chapter.sections.reduce(
        (total, section) =>
          total + (contradictionsBySection.get(section.key)?.length ?? 0),
        0,
      ),
      children: chapter.sections.map((section) => ({
        id: sectionAnchorId(chapter.id, section.key),
        label: section.title,
        tone: sectionTone(section),
        count: sectionCount(section),
      })),
    }),
  );

  return (
    <section className={cn("space-y-6")}>
      <UnderstandingActionCard
        acknowledgingAssumption={acknowledgeAssumptionMutation.isPending}
        alreadyConfirmed={confirmedChapters.has(
          ASSUMPTIONS_CONTRADICTIONS_CHAPTER_ID,
        )}
        assumptionsNeedingReview={(
          (understanding.content.assumptions ??
            []) as readonly AssumptionEntry[]
        ).filter((assumption) => assumption.needsReview)}
        clarificationQuestionsContent={
          publicReview ? clarificationQuestionsContent : undefined
        }
        contradictions={contradictions}
        dismissingContradiction={dismissContradictionMutation.isPending}
        eventId={understanding.eventId ?? undefined}
        hasRemainingBriefDriftContradiction={
          !readOnly && hasRemainingBriefDriftContradiction
        }
        onAcknowledgeAssumption={
          !readOnly && planId
            ? (entry) =>
                acknowledgeAssumptionMutation.mutate({
                  assumption: entry.assumption,
                  basis: entry.basis,
                })
            : undefined
        }
        onAutoConfirmChapter={
          !readOnly && planId && !chapterMutation.isPending
            ? () =>
                chapterMutation.mutate({
                  chapterId: ASSUMPTIONS_CONTRADICTIONS_CHAPTER_ID,
                  confirm: true,
                })
            : undefined
        }
        onDismissContradiction={
          !readOnly && planId
            ? (entry) => dismissContradictionMutation.mutate(entry)
            : undefined
        }
      />

      <div className={cn("lg:grid lg:grid-cols-3 lg:gap-8 xl:grid-cols-4")}>
        {/* The wrapper stretches to the full row height so the sticky
            outline has room to travel while the chapters scroll. */}
        <div className={cn("hidden lg:block")}>
          <DocumentOutline
            className={cn(
              "sticky top-24 max-h-screen overflow-y-auto rounded-xl bg-surface-subtle p-4 border border-border",
            )}
            items={outlineItems}
            onNavigate={handleOutlineNavigate}
          />
        </div>

        <div className={cn("min-w-0 lg:col-span-2 xl:col-span-3")}>
          {/*
            `type='single' collapsible` gives the one-chapter-at-a-time rule
            natively, and drives the open/close animation off the accordion
            keyframes — which, unlike the collapsible ones, have the
            `@property --radix-accordion-content-height` declaration their
            height interpolation depends on.
          */}
          <Accordion
            className={cn("space-y-3")}
            collapsible
            onValueChange={setOpenChapterId}
            type="single"
            value={openChapterId}
          >
            {chapters.map((chapter) => {
              const fill = chapterFillCount(chapter, understanding.content);
              return (
                <AccordionItem
                  className={cn(
                    "scroll-mt-24 overflow-hidden rounded-xl border border-border bg-surface ",
                  )}
                  id={chapter.id}
                  key={chapter.id}
                  value={chapter.id}
                >
                  <AccordionTrigger
                    bare
                    className={cn(
                      "w-full items-center justify-between gap-4 bg-surface-subtle px-5 py-5 text-left text-sm data-[state=open]:bg-primary-subtle/40 [&[data-state=open]_[data-chapter-chevron]]:rotate-90",
                    )}
                  >
                    <span className={cn("flex items-center gap-3")}>
                      <Icon
                        className={cn("shrink-0 text-foreground-muted")}
                        name={chapter.icon}
                        size={14}
                      />
                      <span className={cn("font-medium text-foreground")}>
                        {chapter.title}
                      </span>
                    </span>
                    <span className={cn("flex shrink-0 items-center gap-3")}>
                      <span
                        className={cn(
                          "hidden text-xs text-foreground-muted sm:inline",
                        )}
                      >
                        {fill.filled} of {fill.total} captured
                      </span>
                      {/*
                      Rotation is driven by the trigger's own `data-state`
                      (see the arbitrary variant above) rather than a React
                      prop, so the chevron turns in the same paint as the
                      panel rather than on a separate render.
                    */}
                      <Icon
                        className={cn(
                          "text-foreground-muted transition-transform duration-300 ease-in-out",
                        )}
                        data-chapter-chevron=""
                        name="ArrowRight2"
                        size={14}
                      />
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className={cn("px-5 pb-7 pt-6 sm:px-6")}>
                    <div>
                      {chapter.sections.map((section, sectionIndex) => {
                        const inlineContradictions =
                          section.key !== "contradictions"
                            ? (contradictionsBySection.get(section.key) ?? [])
                            : [];
                        const editable =
                          Boolean(planId) &&
                          !readOnly &&
                          EDITABLE_SECTIONS.has(section.key);
                        return (
                          <section
                            className={cn(
                              "relative scroll-mt-24 py-8 first:pt-0",
                            )}
                            id={sectionAnchorId(chapter.id, section.key)}
                            key={section.key}
                          >
                            <div className={cn("group/editor relative mb-5")}>
                              {canConfirm && planId && sectionIndex === 0 ? (
                                <MainButton
                                  ariaLabel={
                                    confirmedChapters.has(chapter.id)
                                      ? "Mark chapter as unconfirmed"
                                      : "Confirm chapter"
                                  }
                                  className={cn(
                                    "absolute top-0 group-has-data-[section-editor-state=editing]/editor:hidden",
                                    editable ? "right-0" : "right-10",
                                    confirmedChapters.has(chapter.id)
                                      ? "text-success"
                                      : "text-primary",
                                  )}
                                  isDisabled={chapterMutation.isPending}
                                  onClick={() =>
                                    chapterMutation.mutate({
                                      chapterId: chapter.id,
                                      confirm: !confirmedChapters.has(
                                        chapter.id,
                                      ),
                                    })
                                  }
                                  size="sm"
                                  title={
                                    confirmedChapters.has(chapter.id)
                                      ? "Chapter confirmed"
                                      : "Confirm chapter"
                                  }
                                  type="button"
                                  variant="ghost"
                                >
                                  <Icon
                                    name={
                                      confirmedChapters.has(chapter.id)
                                        ? "TickCircle"
                                        : "TaskSquare"
                                    }
                                    size={15}
                                  />
                                  {confirmedChapters.has(chapter.id)
                                    ? "Chapter confirmed"
                                    : "Confirm chapter"}
                                </MainButton>
                              ) : null}
                              <div
                                className={cn(
                                  editable &&
                                    !readOnly &&
                                    planId &&
                                    sectionIndex === 0
                                    ? "pr-52"
                                    : editable ||
                                        (canConfirm &&
                                          planId &&
                                          sectionIndex === 0)
                                      ? "pr-40"
                                      : undefined,
                                )}
                              >
                                <h4
                                  className={cn(
                                    "m-0 text-xl font-medium text-foreground",
                                  )}
                                >
                                  {section.title}
                                </h4>
                              </div>
                              {editable && planId ? (
                                <SectionEditor
                                  content={understanding.content}
                                  planId={planId}
                                  sectionKey={section.key}
                                />
                              ) : null}
                            </div>
                            <ProvenanceChips
                              chips={provenance?.[section.key]}
                            />
                            {inlineContradictions.length > 0 ? (
                              <InlineContradictionChips
                                entries={inlineContradictions}
                              />
                            ) : null}
                            <div>
                              {section.key === "audience" ? (
                                <AudienceUnderstandingView
                                  audience={understanding.content.audience}
                                />
                              ) : section.key === "eventIdentity" ? (
                                /*
                                 * The identity facts are short and glanceable, so
                                 * they get a compact summary card instead of the
                                 * shared field grid's one-rule-per-fact stack.
                                 */
                                <EventIdentityUnderstandingView
                                  identity={understanding.content.eventIdentity}
                                />
                              ) : section.key === "objectives" ? (
                                /*
                                 * Objectives get a dedicated card so the KPIs
                                 * read as a countable set of measurable targets
                                 * rather than more undifferentiated prose.
                                 */
                                <ObjectivesUnderstandingView
                                  objectives={understanding.content.objectives}
                                />
                              ) : section.key === "stakeholders" ? (
                                /*
                                 * Stakeholders get a dedicated card-per-person view
                                 * rather than the shared field grid, which gave no
                                 * clear boundary between one stakeholder and the next.
                                 */
                                <StakeholdersUnderstandingView
                                  stakeholders={
                                    understanding.content.stakeholders
                                  }
                                />
                              ) : (
                                /*
                                 * Every remaining section shares one shape —
                                 * yes/no requirements, short lists and notes —
                                 * so they get one consistent card rather than a
                                 * bespoke view each. Sections above this branch
                                 * are the exceptions with genuinely distinct
                                 * semantics.
                                 */
                                <SectionUnderstandingCard
                                  value={
                                    section.key === "budget"
                                      ? budgetSectionValue
                                      : sectionValue(
                                          understanding.content,
                                          section.key,
                                        )
                                  }
                                />
                              )}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </div>
      </div>
    </section>
  );
}

export function BriefUnderstandingMeta({
  understanding,
}: {
  readonly understanding: BriefUnderstanding;
}) {
  const statusLabel: Record<string, string> = {
    DRAFT: "Draft",
    UNDER_REVIEW: "Under review",
    CHANGES_REQUESTED: "Changes requested",
    CONFIRMED: "Client confirmed",
  };
  const statusVariant: Record<
    string,
    "warning" | "info" | "danger" | "success"
  > = {
    DRAFT: "warning",
    UNDER_REVIEW: "warning",
    CHANGES_REQUESTED: "danger",
    CONFIRMED: "success",
  };
  const confirmedChapterCount = understanding.confirmedChapters?.length ?? 0;
  const chapterProgress = Math.min(
    Math.round((confirmedChapterCount / UNDERSTANDING_CHAPTER_COUNT) * 100),
    100,
  );

  return (
    <div
      aria-label="Brief Understanding status"
      className={cn("flex w-full items-center justify-between gap-6")}
    >
      <div className={cn("flex items-start justify-end gap-6")}>
        <Badge
          aria-label="Document status"
          variant={statusVariant[understanding.status] ?? "warning"}
        >
          {statusLabel[understanding.status] ?? understanding.status}
        </Badge>
        <Badge aria-label="Current version" variant="outline">
          Version {understanding.latestVersionNumber}
        </Badge>
      </div>
      <div
        aria-label="Chapter confirmation"
        className={cn("flex items-center min-w-0 gap-2")}
      >
        <Progress
          aria-label={`${chapterProgress}% of Brief Understanding chapters confirmed`}
          className={cn("h-1.5 w-44 bg-surface-subtle")}
          indicatorClassName={cn("bg-primary")}
          value={chapterProgress}
        />
        <p className={cn("text-xs font-foreground-muted/20")}>
          {confirmedChapterCount}/{UNDERSTANDING_CHAPTER_COUNT} captured
        </p>
      </div>
    </div>
  );
}

export function BriefUnderstandingReviewPanel({
  clientContacts,
  eventId,
  planId,
  latestVersionNumber,
  allChaptersConfirmed = true,
  confirmedUnedited = false,
}: {
  readonly clientContacts: readonly ClientContact[];
  readonly eventId?: string;
  readonly planId: string;
  readonly latestVersionNumber: number;
  readonly allChaptersConfirmed?: boolean;
  /** True when the client has confirmed this brief and no section has been edited since. */
  readonly confirmedUnedited?: boolean;
}) {
  const reviewQuery = useBriefUnderstandingReviewStatus(planId);
  const sendReview = useCreateBriefUnderstandingReviewLinkMutation(planId);
  const confirmAll = useConfirmAllUnderstandingChaptersMutation(
    planId,
    eventId,
  );
  const recipients = reviewQuery.data?.recipients ?? [];
  const pending = recipients.filter(
    (recipient) => recipient.status === "PENDING" && !recipient.expired,
  );
  const changes = recipients.filter(
    (recipient) => recipient.status === "CHANGES_REQUESTED",
  );

  if (pending.length > 0 && changes.length === 0) {
    return (
      <InlineNotice
        icon={<Icon name="Clock" size={14} />}
        title="Awaiting client confirmation"
        tone="warn"
      >
        {`Sent to ${pending
          .map(
            (recipient) =>
              recipient.clientName || recipient.clientEmail || "client",
          )
          .join(", ")}.`}
      </InlineNotice>
    );
  }

  const changesNotice =
    changes.length > 0 ? (
      <InlineNotice
        icon={<Icon name="Danger" size={14} />}
        title="Client changes requested"
        tone="warn"
      >
        <div>
          {changes.map((recipient) => (
            <div
              className={cn("mt-2")}
              key={recipient.clientEmail ?? recipient.clientName}
            >
              <div className={cn("text-xs font-medium text-foreground")}>
                {recipient.clientName || recipient.clientEmail}
              </div>
              <p className={cn("m-0 mt-0.5 text-xs text-foreground-muted")}>
                {recipient.clientComment}
              </p>
            </div>
          ))}
        </div>
      </InlineNotice>
    ) : null;

  /*
   * Only one reason can still block sharing: the confirmed-and-unchanged case
   * returns early below with its own success notice, so it never reaches the
   * action strip or its disabled button.
   */
  const blockedReason = allChaptersConfirmed
    ? null
    : "Confirm all chapters first";

  /*
   * The confirmed-and-unchanged case is the only genuinely successful
   * terminal state here. It returns early through the shared InlineNotice
   * treatment because there is nothing left to share until the document is
   * edited and a new review cycle begins.
   */
  if (confirmedUnedited) {
    return (
      <div className={cn("space-y-3")}>
        {changesNotice}
        <InlineNotice
          icon={<Icon name="TickCircle" size={14} />}
          title="Client confirmed"
          tone="ok"
        >
          {`Version ${latestVersionNumber} is signed off with no outstanding changes. Edit a section whenever you need to start a new review cycle.`}
        </InlineNotice>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3")}>
      {changesNotice}
      <section
        aria-labelledby="client-confirmation-heading"
        className={cn(
          "overflow-hidden rounded-xl border border-border bg-primary-subtle",
        )}
      >
        <div className={cn("grid gap-4 p-2 lg:grid-cols-3")}>
          <div className={cn("p-5 sm:p-7 lg:col-span-2")}>
            <h2
              className={cn(
                "mt-3 text-xl font-semibold tracking-tight text-foreground",
              )}
              id="client-confirmation-heading"
            >
              Share the Brief Understanding with the client
            </h2>
            <p
              className={cn(
                "mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted",
              )}
            >
              {blockedReason === "Confirm all chapters first"
                ? "Confirm every chapter before sharing this brief with the client."
                : latestVersionNumber > 0
                  ? `Version ${latestVersionNumber} is confirmed. Sharing will start a new review cycle.`
                  : "Ask the client stakeholders to confirm the brief has been understood correctly."}
            </p>
            {blockedReason ? (
              <MainButton
                className={cn("mt-6")}
                isDisabled={confirmAll.isPending}
                isLoading={confirmAll.isPending}
                onClick={() => confirmAll.mutate(undefined)}
                size="sm"
                type="button"
              >
                <Icon className={cn("mr-2")} name="TickCircle" size={16} />
                Confirm all {UNDERSTANDING_CHAPTER_COUNT} chapters
              </MainButton>
            ) : null}
            <ShareForReviewFlow
              clientContacts={clientContacts}
              disabled={Boolean(blockedReason)}
              eventId={eventId}
              isSending={sendReview.isPending}
              onSend={(emails) => sendReview.mutateAsync([...emails])}
              subjectDescription={
                latestVersionNumber > 0
                  ? `Share revised brief understanding (v${latestVersionNumber + 1}) with the client stakeholders responsible for confirming it.`
                  : "Share this brief with the client stakeholders responsible for confirming it has been understood correctly."
              }
              triggerClassName={cn(blockedReason ? "mt-3" : "mt-6")}
              triggerLabel={
                latestVersionNumber > 0
                  ? "Share revised brief with client"
                  : "Share with client for review"
              }
            />
          </div>

          <div className={cn("m-3 rounded-xl bg-surface p-5")}>
            <p
              className={cn(
                "mt-2 text-2xl font-semibold tracking-tight text-foreground",
              )}
            >
              {blockedReason ? "Waiting" : "Ready"}
            </p>
            <p className={cn("mt-1 text-sm font-medium text-foreground")}>
              for {blockedReason ? "Chapter confirmation" : "client review"}
            </p>
            <p
              className={cn(
                "mt-3 text-xs leading-relaxed text-foreground-muted",
              )}
            >
              {blockedReason
                ? "The share action unlocks when all chapters are confirmed."
                : latestVersionNumber > 0
                  ? `Revision ${latestVersionNumber} is ready to send.`
                  : "The current brief is ready to send for client confirmation."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
