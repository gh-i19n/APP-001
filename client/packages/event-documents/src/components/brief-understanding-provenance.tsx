"use client";

import type {
  FieldConfirmationStatus,
  FieldProvenance,
  FieldValueSource,
} from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import { useState } from "react";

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
  BRIEF_EXPLICIT: "Client brief",
  AI_INFERENCE: "Suggested by analysis",
  PLANNER_INPUT: "Planner",
  CLIENT_INPUT: "Client-decided",
  SYSTEM_DERIVED: "Derived from event details",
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
    <section
      aria-label="Source details"
      className="mt-3 text-xs leading-relaxed text-foreground-muted"
    >
      <ActionButton
        aria-expanded={visible}
        className="h-auto justify-start gap-1.5 px-0 py-1 text-xs font-medium text-foreground-muted hover:text-foreground"
        onClick={() => setVisible((current) => !current)}
        size="link"
        type="button"
        variant="ghost"
      >
        <Icon className="shrink-0" name="Info" size={13} />
        View sources
        <Icon
          className={cn(
            "shrink-0 transition-transform",
            visible ? "rotate-90" : "",
          )}
          name="ArrowRight2"
          size={12}
        />
      </ActionButton>
      {visible ? (
        <div className="mt-2 space-y-2 pl-5 text-[11px] font-light leading-relaxed">
          {chips.map((chip) => (
            <div key={chip.label}>
              <p className="m-0 text-info-blue">
                <span
                  className="font-medium
                "
                >
                  {chip.label}
                </span>
                {` · ${SOURCE_LABELS[chip.source]} · ${statusHint(chip.status)}`}
              </p>
              {chip.evidence ? (
                <p className="m-0 mt-0.5 text-info-blue">{chip.evidence}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
