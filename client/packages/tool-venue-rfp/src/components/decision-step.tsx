"use client";

import { Icon } from "@eventorch/icons";
import type { ServiceBrief } from "@eventorch/tool-registry";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/primitives/badge";
import { Separator } from "@eventorch/ui/primitives/separator";
import { Textarea } from "@eventorch/ui/primitives/textarea";
import { useWizard } from "../context";
import { VENUE_TYPE_LABELS } from "../types";

function formatCurrency(n: number | null): string {
  if (n === null) return "Not stated";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

interface DecisionStepProps {
  readonly serviceId: string;
  readonly onBriefGenerated: (brief: ServiceBrief) => void;
}

export function DecisionStep({
  serviceId,
  onBriefGenerated,
}: DecisionStepProps) {
  const { state, dispatch } = useWizard();

  const shortlisted = state.candidates.filter((c) => c.shortlisted);
  const withProposals = state.candidates.filter(
    (c) => c.proposalReceivedAt !== null,
  );
  const candidates = shortlisted.length > 0 ? shortlisted : withProposals;

  const selected = state.candidates.find((c) => c.id === state.selectedVenueId);

  function select(id: string) {
    dispatch({
      type: "SET_SELECTED_VENUE",
      id: state.selectedVenueId === id ? null : id,
    });
  }

  function generateBrief() {
    if (!selected || !state.requirements) return;

    const brief: ServiceBrief = {
      serviceId,
      category: "VENUE_AND_SPACE",
      title: "Venue Brief",
      generatedAt: new Date().toISOString(),
      fields: [
        { key: "selectedVenue", label: "Selected venue", value: selected.name },
        {
          key: "venueType",
          label: "Venue type",
          value: VENUE_TYPE_LABELS[selected.type],
        },
        {
          key: "venueLocation",
          label: "Venue location",
          value: selected.location,
        },
        {
          key: "proposalValue",
          label: "Agreed value",
          value: formatCurrency(selected.proposalValue),
        },
        {
          key: "contactName",
          label: "Venue contact",
          value: selected.contactName || "TBC",
        },
        {
          key: "contactEmail",
          label: "Contact email",
          value: selected.contactEmail || "TBC",
        },
        {
          key: "contactPhone",
          label: "Contact phone",
          value: selected.contactPhone || "TBC",
        },
        {
          key: "eventType",
          label: "Event type",
          value: state.requirements.eventType,
        },
        {
          key: "attendance",
          label: "Expected attendance",
          value: state.requirements.estimatedAttendance,
        },
        {
          key: "startDate",
          label: "Event start",
          value: state.requirements.startDate,
        },
        {
          key: "endDate",
          label: "Event end",
          value: state.requirements.endDate,
        },
        {
          key: "location",
          label: "Preferred location",
          value: state.requirements.preferredLocation,
        },
        {
          key: "budgetMin",
          label: "Budget min",
          value: state.requirements.budgetMin,
        },
        {
          key: "budgetMax",
          label: "Budget max",
          value: state.requirements.budgetMax,
        },
        { key: "rfpDocument", label: "RFP document", value: state.rfpDocument },
        {
          key: "proposalNotes",
          label: "Proposal notes",
          value: selected.proposalNotes || "",
        },
        {
          key: "decisionNotes",
          label: "Decision notes",
          value: state.decisionNotes,
        },
      ],
    };

    onBriefGenerated(brief);
  }

  const canGenerate = !!state.selectedVenueId && !!state.requirements;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm font-medium text-foreground">
          Final venue selection
        </p>
        <p className="text-xs text-foreground-muted mt-0.5">
          Select the winning venue to generate the service brief sent to
          coordination.
        </p>
      </div>

      {candidates.length === 0 ? (
        <div className="flex items-center gap-2 p-3 rounded-md bg-warning/10 border border-warning/20 text-xs text-foreground-muted">
          <Icon
            name="AlertTriangle"
            size={13}
            className="flex-shrink-0 text-warning"
          />
          No proposals recorded. Go back and mark proposals as received.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {candidates.map((c) => {
            const isSelected = state.selectedVenueId === c.id;
            return (
              <ActionButton
                key={c.id}
                type="button"
                variant="ghost"
                onClick={() => select(c.id)}
                className={cn(
                  "flex items-start justify-between gap-3 p-4 h-auto rounded-lg border text-left transition-all w-full whitespace-normal shadow-none",
                  isSelected
                    ? "border-accent bg-accent/5 ring-1 ring-accent/30"
                    : "border-border bg-surface hover:border-foreground-muted",
                )}
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">
                      {c.name}
                    </span>
                    <Badge variant="secondary" className="text-xs font-normal">
                      {VENUE_TYPE_LABELS[c.type]}
                    </Badge>
                    {c.shortlisted && (
                      <Badge className="text-xs bg-accent/10 text-accent border-accent/20">
                        <Icon name="Star" size={9} className="mr-0.5" />
                        Shortlisted
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-foreground-muted flex items-center gap-1">
                    <Icon name="MapPin" size={11} />
                    {c.location}
                  </p>
                  {c.proposalValue !== null && (
                    <p className="text-xs text-foreground-muted font-medium mt-0.5">
                      {formatCurrency(c.proposalValue)}
                    </p>
                  )}
                  {c.proposalNotes && (
                    <p className="text-xs text-foreground-muted mt-0.5 line-clamp-2">
                      {c.proposalNotes}
                    </p>
                  )}
                </div>
                <div
                  className={cn(
                    "flex items-center justify-center size-5 rounded-full border flex-shrink-0 mt-0.5",
                    isSelected ? "border-accent bg-accent" : "border-border",
                  )}
                >
                  {isSelected && (
                    <Icon name="Check" size={11} className="text-surface" />
                  )}
                </div>
              </ActionButton>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label
          className="text-sm font-medium text-foreground"
          htmlFor="decision-notes"
        >
          Decision notes
        </label>
        <Textarea
          id="decision-notes"
          rows={3}
          placeholder="Why was this venue selected? Key terms agreed, next steps…"
          className="resize-none"
          value={state.decisionNotes}
          onChange={(e) =>
            dispatch({ type: "SET_DECISION_NOTES", notes: e.target.value })
          }
        />
      </div>

      <Separator />

      <div className="flex items-center justify-between">
        <ActionButton
          type="button"
          variant="ghost"
          icon={<Icon name="ArrowLeft" size={14} />}
          isLeftIconVisible
          onClick={() => dispatch({ type: "SET_STEP", step: "proposals" })}
        >
          Back
        </ActionButton>

        <ActionButton
          type="button"
          isDisabled={!canGenerate}
          onClick={generateBrief}
          className="gap-2"
          icon={<Icon name="FileCheck" size={14} />}
          isLeftIconVisible
        >
          Generate venue brief
        </ActionButton>
      </div>
    </div>
  );
}
