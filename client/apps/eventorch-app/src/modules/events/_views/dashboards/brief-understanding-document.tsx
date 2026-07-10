"use client";

import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
import {
  DocumentOutline,
  type DocumentOutlineItem,
  type DocumentOutlineTone,
} from "@eventorch/ui/components/document-outline";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { MultiSelect } from "@eventorch/ui/lib/inputs/multi-select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { FormProvider, useForm } from "react-hook-form";
import Link from "next/link";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import type {
  BriefUnderstanding,
  ClientContact,
  CorporateEventNormalization,
} from "../../types/corporate-planning";
import {
  useBriefUnderstandingReviewStatus,
  useCreateBriefUnderstandingReviewLinkMutation,
} from "../../hooks/use-corporate-plan";
import { ClarificationQuestionsPanel } from "../planning/clarification-questions-panel";
import {
  contradictionSummary,
  type ContradictionEntry,
} from "./brief-understanding-contradiction";
import { UnderstandingFieldList } from "./understanding-field-list";
import {
  EventIdentityEditor,
  UobObjectivesEditor,
  UobAudienceEditor,
  BudgetEditor,
} from "./uob-section-editors";
import { AudienceUnderstandingView } from "./audience-understanding-view";

interface BriefUnderstandingDocumentProperties {
  readonly understanding: BriefUnderstanding;
  readonly planId?: string;
  readonly clientContacts?: readonly ClientContact[];
  readonly publicReview?: boolean;
  readonly clarificationQuestionsContent?: React.ReactNode;
}

interface UnderstandingSection {
  readonly key: keyof CorporateEventNormalization;
  readonly title: string;
  readonly wide?: boolean;
}

interface UnderstandingChapter {
  readonly id: string;
  readonly title: string;
  readonly sections: readonly UnderstandingSection[];
  readonly singleColumn?: boolean;
}

const chapters: readonly UnderstandingChapter[] = [
  {
    id: "uob-identity",
    title: "What the event is and why it exists",
    singleColumn: true,
    sections: [
      { key: "eventIdentity", title: "Executive summary" },
      { key: "objectives", title: "Purpose, objectives and success" },
    ],
  },
  {
    id: "uob-audience",
    title: "Who it is for and what they should experience",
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
    title: "What appears to be required",
    sections: [
      { key: "programme", title: "Format, content and programme" },
      { key: "venueAndSpaces", title: "Venue and environment" },
      {
        key: "avProductionAndTechnology",
        title: "Production and technology",
      },
      { key: "communications", title: "Communications" },
      { key: "registration", title: "Registration" },
      { key: "services", title: "Services and delivery scope" },
    ],
  },
  {
    id: "uob-constraints",
    title: "What limits, risks or affects delivery",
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
  {
    id: "uob-confirmation",
    title: "What still requires confirmation",
    singleColumn: true,
    sections: [
      { key: "assumptions", title: "Assumptions" },
      { key: "contradictions", title: "Contradictions" },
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
    <div className="mb-4 space-y-2">
      {entries.map((entry, index) => (
        <a
          className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-tint/30 px-3 py-2 transition-colors hover:border-warn/60"
          href="#uob-confirmation"
          key={index}
        >
          <Icon
            className="mt-0.5 shrink-0 text-warn"
            name="AlertTriangle"
            size={13}
          />
          <span className="min-w-0 text-xs leading-relaxed text-ink">
            {contradictionSummary(entry)}
          </span>
        </a>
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

function ContradictionList({
  contradictions,
}: {
  readonly contradictions: readonly ContradictionEntry[];
}) {
  if (contradictions.length === 0) {
    return <p className="text-sm text-ink-4">No contradictions detected.</p>;
  }

  return (
    <div className="space-y-3">
      {contradictions.map((item, index) => (
        <div
          className="rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2.5"
          key={index}
        >
          <p className="m-0 text-sm leading-relaxed text-ink">
            {contradictionSummary(item)}
          </p>
        </div>
      ))}
    </div>
  );
}

const EDITABLE_SECTIONS = new Set([
  "eventIdentity",
  "objectives",
  "audience",
  "budget",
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
  if (sectionKey === "budget") {
    return <BudgetEditor content={content.budget} planId={planId} />;
  }
  return null;
}

export function BriefUnderstandingDocument({
  understanding,
  planId,
  clientContacts,
  publicReview = false,
  clarificationQuestionsContent,
}: BriefUnderstandingDocumentProperties) {
  const confirmed = understanding.status === "CONFIRMED";
  const statusLabel = {
    DRAFT: "Draft",
    UNDER_REVIEW: "Under review",
    CHANGES_REQUESTED: "Changes requested",
    CONFIRMED: "Confirmed",
  }[understanding.status];

  const contradictions = (understanding.content.contradictions ??
    []) as readonly ContradictionEntry[];
  const contradictionsBySection = groupContradictionsBySection(contradictions);
  const reviewAssumptionCount = (
    understanding.content.assumptions ?? []
  ).filter(
    (assumption) =>
      typeof assumption === "object" &&
      assumption !== null &&
      (assumption as { needsReview?: boolean }).needsReview === true,
  ).length;

  const chapterTone = (chapter: UnderstandingChapter): DocumentOutlineTone => {
    if (chapter.id === "uob-confirmation") {
      if (contradictions.length > 0) return "risk";
      if (reviewAssumptionCount > 0) return "warn";
      return "ok";
    }
    return chapter.sections.some((section) =>
      contradictionsBySection.has(section.key),
    )
      ? "warn"
      : "default";
  };

  const outlineItems: readonly DocumentOutlineItem[] = chapters.map(
    (chapter) => ({
      id: chapter.id,
      label: chapter.title,
      tone: chapterTone(chapter),
      count:
        chapter.id === "uob-confirmation"
          ? contradictions.length + reviewAssumptionCount
          : chapter.sections.reduce(
              (total, section) =>
                total + (contradictionsBySection.get(section.key)?.length ?? 0),
              0,
            ),
    }),
  );

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <AiGeneratedMarker label="AI-augmented brief understanding" />
            <Badge variant={confirmed ? "successOutline" : "warningOutline"}>
              {statusLabel}
            </Badge>
          </div>
          <h2 className="m-0 font-serif text-3xl font-medium tracking-tight text-ink">
            Brief Understanding
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
            Review Eventorch&apos;s interpretation before creative development.
            Client confirmation creates an immutable version and unlocks Big
            Idea generation.
          </p>
          {contradictions.length > 0 || reviewAssumptionCount > 0 ? (
            <a
              className="mt-3 inline-flex items-center gap-2 rounded-md border border-warn/30 bg-warn-tint/30 px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-warn/60"
              href="#uob-confirmation"
            >
              <Icon className="text-warn" name="AlertTriangle" size={13} />
              {[
                contradictions.length > 0
                  ? `${contradictions.length} contradiction${contradictions.length === 1 ? "" : "s"}`
                  : null,
                reviewAssumptionCount > 0
                  ? `${reviewAssumptionCount} assumption${reviewAssumptionCount === 1 ? "" : "s"} to review`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              <span className="text-ink-4">— review below</span>
            </a>
          ) : (
            <p className="mt-3 inline-flex items-center gap-2 text-xs text-ink-4">
              <Icon className="text-ok" name="CheckCircle2" size={13} />
              No contradictions or review assumptions outstanding.
            </p>
          )}
        </div>
        {confirmed && !publicReview ? (
          <p className="m-0 text-xs text-ink-4">
            Confirmed version {understanding.latestVersionNumber}
          </p>
        ) : null}
      </div>

      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[15rem_minmax(0,1fr)]">
        <DocumentOutline
          className="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto lg:block"
          items={outlineItems}
        />

        <div className="min-w-0 space-y-12">
          {chapters.map((chapter, chapterIndex) => (
            <section className="scroll-mt-24" id={chapter.id} key={chapter.id}>
              <div className="mb-5 flex items-baseline gap-3 border-b border-rule pb-3">
                <span className="font-mono text-sm text-ink-5">
                  {chapterIndex + 1}
                </span>
                <h3 className="m-0 font-serif text-xl font-medium text-ink">
                  {chapter.title}
                </h3>
              </div>
              <div
                className={
                  chapter.singleColumn
                    ? "grid gap-6"
                    : "grid gap-6 lg:grid-cols-2"
                }
              >
                {chapter.sections.map((section) => {
                  const inlineContradictions =
                    section.key !== "contradictions"
                      ? (contradictionsBySection.get(section.key) ?? [])
                      : [];
                  return (
                    <section
                      className={
                        section.wide && !chapter.singleColumn
                          ? "rounded-lg border border-rule bg-eo-card p-4 lg:col-span-2"
                          : "rounded-lg border border-rule bg-eo-card p-4"
                      }
                      key={section.key}
                    >
                      <div className="mb-4 flex items-center gap-2">
                        <AiGeneratedMarker iconOnly />
                        <h4 className="m-0 text-lg font-medium text-ink">
                          {section.title}
                        </h4>
                      </div>
                      {inlineContradictions.length > 0 ? (
                        <InlineContradictionChips
                          entries={inlineContradictions}
                        />
                      ) : null}
                      <div className="max-h-80 overflow-y-auto hide-scrollbar">
                        {section.key === "contradictions" ? (
                          <ContradictionList contradictions={contradictions} />
                        ) : section.key === "audience" ? (
                          <AudienceUnderstandingView
                            audience={understanding.content.audience}
                          />
                        ) : (
                          <UnderstandingFieldList
                            value={sectionValue(
                              understanding.content,
                              section.key,
                            )}
                          />
                        )}
                      </div>
                      {planId &&
                      !publicReview &&
                      EDITABLE_SECTIONS.has(section.key) ? (
                        <div className="mt-4 border-t border-rule pt-4">
                          <SectionEditor
                            content={understanding.content}
                            planId={planId}
                            sectionKey={section.key}
                          />
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
              {chapter.id === "uob-confirmation" && !publicReview ? (
                <div className="pt-6">
                  <ClarificationQuestionsPanel
                    clientContacts={clientContacts ?? []}
                    eventId={understanding.eventId}
                    layout="grid"
                    planId={planId}
                    showHeader={false}
                    showSectionIntro
                  />
                </div>
              ) : null}
              {chapter.id === "uob-confirmation" &&
              publicReview &&
              clarificationQuestionsContent ? (
                <div className="pt-6">{clarificationQuestionsContent}</div>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}

export function BriefUnderstandingReviewPanel({
  clientContacts,
  eventId,
  planId,
  latestVersionNumber,
}: {
  readonly clientContacts: readonly ClientContact[];
  readonly eventId?: string;
  readonly planId: string;
  readonly latestVersionNumber: number;
}) {
  const reviewQuery = useBriefUnderstandingReviewStatus(planId);
  const sendReview = useCreateBriefUnderstandingReviewLinkMutation(planId);
  const form = useForm<{ recipients: string[] }>({
    defaultValues: { recipients: [] },
  });
  const selectedEmails = form.watch("recipients");
  const [error, setError] = useState<string | null>(null);
  const recipients = reviewQuery.data?.recipients ?? [];
  const pending = recipients.filter(
    (recipient) => recipient.status === "PENDING" && !recipient.expired,
  );
  const changes = recipients.filter(
    (recipient) => recipient.status === "CHANGES_REQUESTED",
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    sendReview.mutate(selectedEmails, {
      onSuccess: () => form.reset({ recipients: [] }),
      onError: (mutationError) =>
        setError(
          getApiErrorMessage(
            mutationError,
            "Unable to send the brief understanding for client review.",
          ),
        ),
    });
  }

  if (pending.length > 0 && changes.length === 0) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3">
        <Icon
          className="mt-0.5 shrink-0 text-amber-600"
          name="Clock"
          size={14}
        />
        <div>
          <div className="text-xs font-medium text-ink">
            Awaiting client confirmation
          </div>
          <p className="m-0 mt-0.5 text-xs text-ink-3">
            Sent to{" "}
            {pending
              .map(
                (recipient) =>
                  recipient.clientName || recipient.clientEmail || "client",
              )
              .join(", ")}
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {changes.length > 0 ? (
        <div className="rounded-lg border border-orange-500/20 bg-orange-500/10 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-medium text-orange-700">
            <Icon name="AlertTriangle" size={14} />
            Client changes requested
          </div>
          {changes.map((recipient) => (
            <div
              className="mt-2"
              key={recipient.clientEmail ?? recipient.clientName}
            >
              <div className="text-xs font-medium text-ink">
                {recipient.clientName || recipient.clientEmail}
              </div>
              <p className="m-0 mt-0.5 text-xs text-ink-3">
                {recipient.clientComment}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      <form
        className="rounded-lg border border-accent/20 bg-accent-tint p-4"
        onSubmit={handleSubmit}
      >
        <div className="text-xs font-medium text-ink">
          {changes.length > 0 || latestVersionNumber > 0
            ? `Send revised brief understanding${latestVersionNumber > 0 ? ` (v${latestVersionNumber + 1})` : ""}`
            : "Send for client confirmation"}
        </div>
        <p className="m-0 mt-0.5 text-xs text-ink-3">
          {latestVersionNumber > 0 && changes.length === 0
            ? `Version ${latestVersionNumber} is confirmed. Sending will start a new review cycle.`
            : "Select the saved client contacts responsible for confirming that the brief has been understood correctly."}
        </p>
        {clientContacts.length > 0 ? (
          <FormProvider {...form}>
            <div className="mt-3">
              <MultiSelect
                className="min-h-10 w-full bg-eo-card"
                name="recipients"
                options={clientContacts.map((contact) => ({
                  value: contact.email,
                  label: `${contact.name} · ${contact.email}${contact.role ? ` · ${contact.role}` : ""}`,
                }))}
                placeholder="Select client contacts"
              />
            </div>
          </FormProvider>
        ) : (
          <p className="m-0 mt-3 text-xs text-danger">
            No client contacts are saved for this event.{" "}
            {eventId ? (
              <Link
                className="underline underline-offset-2 hover:text-danger/80"
                href={`/events/${eventId}/people`}
              >
                Add contacts in the People page
              </Link>
            ) : (
              <span>Add contacts in the People page</span>
            )}
            .
          </p>
        )}
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {error ? (
            <p className="m-0 text-xs text-danger">{error}</p>
          ) : (
            <span />
          )}
          <Button
            className="w-full justify-center sm:w-auto"
            disabled={selectedEmails.length === 0 || sendReview.isPending}
            size="sm"
            type="submit"
            variant="primary"
          >
            <Icon name="ExternalLink" size={13} />
            {sendReview.isPending
              ? "Sending..."
              : `Send to ${selectedEmails.length} client${selectedEmails.length === 1 ? "" : "s"}`}
          </Button>
        </div>
      </form>
    </div>
  );
}
