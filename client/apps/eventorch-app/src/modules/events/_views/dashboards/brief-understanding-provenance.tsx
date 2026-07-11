"use client";

import { Badge } from "@eventorch/ui/components/badge";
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

function chipVariant(
  status: FieldConfirmationStatus,
): "successOutline" | "warningOutline" | "dangerOutline" | "secondaryOutline" {
  switch (status) {
    case "CONFIRMED":
      return "successOutline";
    case "DISPUTED":
      return "dangerOutline";
    default:
      return "warningOutline";
  }
}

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
 * Provenance markers for one section's canonical facts: which source each
 * value came from and how settled it is. Presentation-only.
 */
export function ProvenanceChips({
  chips,
}: {
  readonly chips: readonly ProvenanceChip[] | undefined;
}) {
  if (!chips || chips.length === 0) return null;
  return (
    <div className="mb-3 flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <Badge
          className="gap-1 px-2 py-0.5 text-xs font-normal"
          key={chip.label}
          title={`${chip.label}: ${SOURCE_LABELS[chip.source]} · ${statusHint(chip.status)}${chip.evidence ? ` — ${chip.evidence}` : ""}`}
          variant={chipVariant(chip.status)}
        >
          <span className="font-medium">{chip.label}</span>
          <span className="text-ink-5">·</span>
          <span>{SOURCE_LABELS[chip.source]}</span>
        </Badge>
      ))}
    </div>
  );
}
