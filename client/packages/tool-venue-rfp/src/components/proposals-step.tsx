"use client";

import { MainButton } from "@eventorch/ui/lib/button";
import { Badge } from "@eventorch/ui/components/badge";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { Separator } from "@eventorch/ui/components/separator";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useWizard } from "../context";
import { VENUE_TYPE_LABELS, type VenueCandidate } from "../types";

function formatCurrency(n: number | null): string {
  if (n === null) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

interface ProposalRowProps {
  readonly candidate: VenueCandidate;
  readonly onUpdate: (patch: Partial<VenueCandidate>) => void;
}

// One row in the proposals list: shows a candidate venue and lets the user
// shortlist it, mark a proposal as received, and record its value/notes.
// `onUpdate` bubbles the patch up so the parent wizard state stays the single
// source of truth (this component itself holds no state).
function ProposalRow({ candidate: c, onUpdate }: ProposalRowProps) {
  const hasProposal = c.proposalReceivedAt !== null;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 p-4 rounded-lg border transition-colors",
        c.shortlisted ? "border-accent/40 bg-accent/5" : "border-border bg-surface",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-foreground">{c.name}</span>
            <Badge variant="secondary" className="text-xs font-normal">
              {VENUE_TYPE_LABELS[c.type]}
            </Badge>
            {c.rfpSentAt && (
              <Badge variant="outline" className="text-xs text-success border-success/30">
                RFP sent
              </Badge>
            )}
            {c.shortlisted && (
              <Badge className="text-xs bg-accent text-surface border-accent/20">
                Shortlisted
              </Badge>
            )}
          </div>
          <p className="text-xs text-foreground-muted flex items-center gap-1">
            <Icon name="MapPin" size={11} />
            {c.location}
          </p>
        </div>
        <MainButton
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onUpdate({ shortlisted: !c.shortlisted })}
          icon={<Icon name="Star" size={11} />}
          isLeftIconVisible
          className={cn(
            "h-auto text-xs px-2 py-1 rounded-md border shadow-none transition-colors",
            c.shortlisted
              ? "border-accent/30 bg-accent/10 text-accent hover:bg-accent/10"
              : "border-border bg-surface-subtle text-foreground-muted hover:text-foreground",
          )}
        >
          {c.shortlisted ? "Shortlisted" : "Shortlist"}
        </MainButton>
      </div>

      {!hasProposal ? (
        <MainButton
          type="button"
          variant="ghost"
          size="sm"
          onClick={() =>
            onUpdate({ proposalReceivedAt: new Date().toISOString() })
          }
          icon={<Icon name="Plus" size={11} />}
          isLeftIconVisible
          className="h-auto gap-1.5 text-xs text-foreground-muted hover:text-foreground self-start border border-dashed border-border rounded-md px-3 py-1.5 shadow-none transition-colors"
        >
          Mark proposal received
        </MainButton>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`pval-${c.id}`} className="text-xs">
              Proposal value (£)
            </Label>
            <Input
              id={`pval-${c.id}`}
              type="number"
              min={0}
              placeholder="12500"
              defaultValue={c.proposalValue ?? ""}
              onBlur={(e) =>
                onUpdate({
                  proposalValue: e.target.value ? Number(e.target.value) : null,
                })
              }
            />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor={`pnotes-${c.id}`} className="text-xs">
              Notes / key differentiators
            </Label>
            <Textarea
              id={`pnotes-${c.id}`}
              rows={2}
              placeholder="Includes DDR, AV, breakout rooms…"
              className="resize-none text-xs"
              defaultValue={c.proposalNotes}
              onBlur={(e) => onUpdate({ proposalNotes: e.target.value })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Wizard step for logging proposal responses from the venues that were sent
// an RFP. Lets the user shortlist favourites and capture the value/notes for
// each proposal before moving on to the final decision step.
export function ProposalsStep() {
  const { state, dispatch } = useWizard();

  const hasAnyProposal = state.candidates.some(
    (c) => c.proposalReceivedAt !== null,
  );
  const shortlistedCount = state.candidates.filter((c) => c.shortlisted).length;

  function update(id: string, patch: Partial<VenueCandidate>) {
    dispatch({ type: "UPDATE_CANDIDATE", id, patch });
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-medium text-foreground">Proposals received</p>
        <p className="text-xs text-foreground-muted mt-0.5">
          Mark which venues responded and log their proposal values. Shortlist
          your top contenders.
        </p>
      </div>

      {state.candidates.length === 0 ? (
        <div className="flex items-center gap-2 p-3 rounded-md bg-warning/10 border border-warning/20 text-xs text-foreground-muted">
          <Icon
            name="AlertTriangle"
            size={13}
            className="flex-shrink-0 text-warning"
          />
          No venues in the longlist. Go back and add candidates first.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {state.candidates.map((c) => (
            <ProposalRow
              key={c.id}
              candidate={c}
              onUpdate={(p) => update(c.id, p)}
            />
          ))}
        </div>
      )}

      {shortlistedCount > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-md bg-success/10 border border-success/20 text-xs text-foreground-muted">
          <Icon
            name="CheckCircle2"
            size={13}
            className="flex-shrink-0 text-success"
          />
          {shortlistedCount} {shortlistedCount === 1 ? "venue" : "venues"}{" "}
          shortlisted. Proceed to the decision step to select your final choice.
        </div>
      )}

      <Separator />

      <div className="flex items-center justify-between">
        <MainButton
          type="button"
          variant="ghost"
          icon={<Icon name="ArrowLeft" size={14} />}
          isLeftIconVisible
          onClick={() => dispatch({ type: "SET_STEP", step: "rfp" })}
        >
          Back
        </MainButton>
        <MainButton
          type="button"
          isDisabled={!hasAnyProposal}
          icon={<Icon name="ArrowRight" size={14} />}
          isRightIconVisible
          onClick={() => dispatch({ type: "SET_STEP", step: "decision" })}
        >
          Make decision
        </MainButton>
      </div>
    </div>
  );
}
