"use client";

import { cn } from "@eventorch/ui/lib/utils";
import { useState } from "react";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type {
  FieldConfirmationStatus,
  FieldProvenance,
  FieldValueSource,
} from "../../types/corporate-planning";

export interface ProvenanceChip {
  readonly label: string;
  readonly source: FieldValueSource;
  readonly status: FieldConfirmationStatus;
  readonly evidence: string | null;
}

export type ProvenanceBySection = Record<string, readonly ProvenanceChip[]>;

/**
 * The canonical facts that carry meaningful provenance, mapped to the
 * document section that displays them. Both the dotted AI path and the bare
 * canonical event field resolve to the same (section, label) so a fact
 * recorded either way shows one chip.
 */
const FIELD_TO_SECTION: Record<string, { section: string; label: string }> = {
  "eventIdentity.eventName": { section: "eventIdentity", label: "Name" },
  name: { section: "eventIdentity", label: "Name" },
  "eventIdentity.hostOrganisation": {
    section: "eventIdentity",
    label: "Client",
  },
  corporateClient: { section: "eventIdentity", label: "Client" },
  "eventIdentity.timezone": { section: "eventIdentity", label: "Timezone" },
  timezone: { section: "eventIdentity", label: "Timezone" },
  "eventIdentity.dates": { section: "eventIdentity", label: "Dates" },
  startDate: { section: "eventIdentity", label: "Dates" },
  endDate: { section: "eventIdentity", label: "Dates" },
  "objectives.primaryObjective": {
    section: "objectives",
    label: "Primary objective",
  },
  description: { section: "objectives", label: "Primary objective" },
  "audience.onsitePlanningCount": {
    section: "audience",
    label: "On-site attendees",
  },
  attendeeCount: { section: "audience", label: "Attendance" },
  "budget.total": { section: "budget", label: "Budget" },
  planningBudget: { section: "budget", label: "Budget" },
  "budget.currency": { section: "budget", label: "Currency" },
  planningCurrency: { section: "budget", label: "Currency" },
  "venueAndSpaces.venueName": { section: "venueAndSpaces", label: "Venue" },
  venueName: { section: "venueAndSpaces", label: "Venue" },
  "venueAndSpaces.venueAddress": {
    section: "venueAndSpaces",
    label: "Address",
  },
  venueAddress: { section: "venueAndSpaces", label: "Address" },
};

const SOURCE_LABELS: Record<FieldValueSource, string> = {
  BRIEF_EXPLICIT: "Brief",
  AI_INFERENCE: "AI",
  PLANNER_INPUT: "Planner",
  CLIENT_INPUT: "Client-decided",
  SYSTEM_DERIVED: "System",
  IMPORTED: "Imported",
};

/** Lower = more urgent; picked when a fact is recorded under two paths. */
const STATUS_SEVERITY: Record<FieldConfirmationStatus, number> = {
  DISPUTED: 0,
  REQUIRES_CONFIRMATION: 1,
  PROVISIONAL: 2,
  CONFIRMED: 3,
};

/**
 * Groups field metadata into per-section chips for the recognised canonical
 * facts. Duplicate (section, label) entries collapse to the most urgent
 * status so an open dispute is never hidden behind a confirmed duplicate.
 */
export function buildProvenanceBySection(
  metadata: readonly FieldProvenance[] | undefined,
): ProvenanceBySection {
  if (!metadata || metadata.length === 0) return {};
  const bySectionLabel = new Map<string, ProvenanceChip>();
  const order: string[] = [];

  for (const entry of metadata) {
    const mapping = FIELD_TO_SECTION[entry.fieldPath];
    if (!mapping) continue;
    const key = `${mapping.section}::${mapping.label}`;
    const existing = bySectionLabel.get(key);
    const candidate: ProvenanceChip = {
      label: mapping.label,
      source: entry.source,
      status: entry.confirmationStatus,
      evidence: entry.sourceEvidence,
    };
    if (
      !existing ||
      STATUS_SEVERITY[candidate.status] < STATUS_SEVERITY[existing.status]
    ) {
      if (!existing) order.push(key);
      bySectionLabel.set(key, candidate);
    }
  }

  const result: Record<string, ProvenanceChip[]> = {};
  for (const key of order) {
    const [section] = key.split("::");
    (result[section] ??= []).push(bySectionLabel.get(key)!);
  }
  return result;
}

/** Converts provenance state into short, readable document language. */
function statusHint(status: FieldConfirmationStatus): string {
  switch (status) {
    case "CONFIRMED":
      return "confirmed";
    case "DISPUTED":
      return "disputed — open decision";
    case "REQUIRES_CONFIRMATION":
      return "needs review";
    case "PROVISIONAL":
      return "provisional";
  }
}

/**
 * Shows where canonical facts came from as a quiet source note. Provenance is
 * supporting evidence, so it reads like document metadata rather than a row of
 * coloured status chips competing with the brief itself.
 */
export function ProvenanceChips({
  chips,
}: {
  readonly chips: readonly ProvenanceChip[] | undefined;
}) {
  const [visible, setVisible] = useState(false);
  if (!chips || chips.length === 0) return null;
  return (
    <InlineNotice
      className="mb-5 text-xs leading-relaxed text-foreground-muted"
      tone="info"
    >
      <MainButton
        aria-expanded={visible}
        className="h-auto w-full justify-start px-0 py-0 text-sm font-semibold text-primary hover:text-foreground"
        onClick={() => setVisible((current) => !current)}
        size="link"
        type="button"
        variant="ghost"
      >
        <Icon name="Info" provider="lucide" size={14} />
        Source trail
        <Icon
          className={cn("ml-auto transition-transform", visible ? "rotate-90" : "")}
          name="ChevronRight"
          provider="lucide"
          size={13}
        />
      </MainButton>
      {visible ? (
        <div className="mt-3 pl-6">
          {chips.map((chip) => (
            <p
              className="m-0"
              key={chip.label}
              title={
                chip.evidence
                  ? `${chip.label}: ${chip.evidence}`
                  : `${chip.label}: no source excerpt recorded`
              }
            >
              <span className="font-medium text-foreground-muted">{chip.label}</span>
              <span aria-hidden className="mx-2 text-border">
                /
              </span>
              {SOURCE_LABELS[chip.source]}
              <span aria-hidden className="mx-2 text-border">
                /
              </span>
              {statusHint(chip.status)}
            </p>
          ))}
        </div>
      ) : null}
    </InlineNotice>
  );
}
