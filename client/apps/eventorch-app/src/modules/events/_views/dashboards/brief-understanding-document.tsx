"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@eventorch/ui/components/accordion";
import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { MultiSelect } from "@eventorch/ui/lib/inputs/multi-select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { FormProvider, useForm } from "react-hook-form";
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
import { UnderstandingFieldList } from "./understanding-field-list";
import {
  EventIdentityEditor,
  UobObjectivesEditor,
  UobAudienceEditor,
  BudgetEditor,
} from "./uob-section-editors";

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
}

interface UnderstandingChapter {
  readonly title: string;
  readonly sections: readonly UnderstandingSection[];
  readonly singleColumn?: boolean;
}

const chapters: readonly UnderstandingChapter[] = [
  {
    title: "What the event is and why it exists",
    singleColumn: true,
    sections: [
      { key: "eventIdentity", title: "Executive understanding of the brief" },
      { key: "objectives", title: "Purpose, objectives and success" },
    ],
  },
  {
    title: "Who it is for and what they should experience",
    sections: [
      { key: "audience", title: "Audience and desired response" },
      { key: "stakeholders", title: "Stakeholders and decision makers" },
      {
        key: "brandingAndSignage",
        title: "Experience, brand and creative requirements",
      },
    ],
  },
  {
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
    title: "What limits, risks or affects delivery",
    sections: [
      { key: "budget", title: "Budget understanding of the brief" },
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
    title: "What still requires confirmation",
    singleColumn: true,
    sections: [
      { key: "assumptions", title: "Assumptions" },
      { key: "contradictions", title: "Contradictions" },
    ],
  },
];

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

const contradictionFieldLabels: Record<string, string> = {
  "eventIdentity.eventName": "Event name",
  "eventIdentity.hostOrganisation": "Host organisation",
  "eventIdentity.dates": "Event dates",
  "eventIdentity.duration": "Duration",
  "eventIdentity.eventType": "Event type",
  "objectives.primaryObjective": "Primary objective",
  "objectives.successCriteria": "Success criteria",
  "audience.expectedAttendance": "Expected attendance",
  "audience.audienceProfile": "Audience profile",
  "audience.demographics": "Audience demographics",
  "venueAndSpaces.venueName": "Venue name",
  "venueAndSpaces.venueAddress": "Venue address",
  "venueAndSpaces.capacity": "Venue capacity",
  "venueAndSpaces.city": "Venue city",
  "venueAndSpaces.country": "Venue country",
  "programme.format": "Programme format",
  "programme.duration": "Programme duration",
  "programme.agendaSummary": "Agenda",
  "budget.total": "Budget",
  "budget.currency": "Budget currency",
  "budget.notes": "Budget notes",
  "catering.style": "Catering style",
  "accommodation.roomsRequired": "Rooms required",
  "accommodation.preferredHotel": "Preferred hotel",
  "registration.expectedRegistrations": "Expected registrations",
  "avProductionAndTechnology.requiresStreaming": "Streaming requirement",
  "avProductionAndTechnology.requiresStage": "Stage requirement",
  "sustainability.requiresCarbonReporting": "Carbon reporting",
  "complianceAndGovernance.requiresLicensing": "Licensing requirement",
};

function contradictionLabel(fieldPath: string): string {
  return contradictionFieldLabels[fieldPath] ?? fieldPath;
}

interface ContradictionEntry {
  readonly field1?: string;
  readonly value1?: unknown;
  readonly field2?: string;
  readonly value2?: unknown;
  readonly resolution?: string;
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
            <span className="font-medium">
              {contradictionLabel(item.field1 ?? "")}
            </span>
            {item.value1 !== undefined &&
            item.value1 !== null &&
            item.value1 !== ""
              ? ` is listed as “${String(item.value1)}”`
              : ""}
            {item.field2
              ? `, but ${contradictionLabel(item.field2)}${
                  item.value2 !== undefined &&
                  item.value2 !== null &&
                  item.value2 !== ""
                    ? ` is “${String(item.value2)}”`
                    : ""
                }`
              : ""}
            .
          </p>
          {item.resolution ? (
            <p className="m-0 mt-1 text-xs leading-relaxed text-ink-3">
              {item.resolution}
            </p>
          ) : null}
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

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <AiGeneratedMarker label="AI-augmented understanding of the brief" />
            <Badge variant={confirmed ? "successOutline" : "warningOutline"}>
              {statusLabel}
            </Badge>
          </div>
          <h2 className="m-0 font-serif text-3xl font-medium tracking-tight text-ink">
            Understanding of the Brief
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
            Review Eventorch&apos;s interpretation before creative development.
            Client confirmation creates an immutable version and unlocks Big
            Idea generation.
          </p>
        </div>
        {confirmed && !publicReview ? (
          <p className="m-0 text-xs text-ink-4">
            Confirmed version {understanding.latestVersionNumber}
          </p>
        ) : null}
      </div>

      <Accordion
        className="rounded-lg border border-rule bg-eo-card px-4 sm:px-6"
        type="multiple"
      >
        {chapters.map((chapter, chapterIndex) => (
          <AccordionItem key={chapter.title} value={`chapter-${chapterIndex}`}>
            <AccordionTrigger className="font-serif text-lg text-ink hover:no-underline">
              {chapter.title}
            </AccordionTrigger>
            <AccordionContent>
              <div
                className={
                  chapter.singleColumn
                    ? "grid gap-6 pb-2"
                    : "grid gap-6 pb-2 lg:grid-cols-2"
                }
              >
                {chapter.sections.map((section) => (
                  <section
                    className="rounded-lg border border-rule bg-paper p-4"
                    key={section.key}
                  >
                    <div className="mb-4 flex items-center gap-2">
                      <AiGeneratedMarker iconOnly />
                      <h3 className="m-0 font-serif text-lg font-medium text-ink">
                        {section.title}
                      </h3>
                    </div>
                    <div className="max-h-80 overflow-y-auto hide-scrollbar">
                      {section.key === "contradictions" ? (
                        <ContradictionList
                          contradictions={
                            (understanding.content.contradictions ??
                              []) as readonly ContradictionEntry[]
                          }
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
                ))}
              </div>
              {chapter.title === "What still requires confirmation" &&
              !publicReview ? (
                <div className="pb-4 pt-2">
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
              {chapter.title === "What still requires confirmation" &&
              publicReview &&
              clarificationQuestionsContent ? (
                <div className="pb-4 pt-2">{clarificationQuestionsContent}</div>
              ) : null}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {!publicReview && planId ? (
        <BriefUnderstandingReviewPanel
          clientContacts={clientContacts ?? []}
          latestVersionNumber={understanding.latestVersionNumber}
          planId={planId}
        />
      ) : null}
    </section>
  );
}

function BriefUnderstandingReviewPanel({
  clientContacts,
  planId,
  latestVersionNumber,
}: {
  readonly clientContacts: readonly ClientContact[];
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
            "Unable to send the understanding of the brief for client review.",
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
            ? `Send revised understanding of the brief${latestVersionNumber > 0 ? ` (v${latestVersionNumber + 1})` : ""}`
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
            No client contacts are saved for this event. Add contacts in event
            details first.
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
