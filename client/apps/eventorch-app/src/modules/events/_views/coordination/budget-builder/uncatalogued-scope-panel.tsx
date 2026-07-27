"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { formatCurrency as formatCurrencyBase } from "@eventorch/ui/lib/utils";
import { capabilityLabel, EVENT_CAPABILITIES } from "./budget-categories";
import type { EventCapability } from "../../../types/corporate-planning";
import type {
  ResolveUncataloguedPayload,
  UncataloguedItem,
} from "../../../types/budget-estimate";

interface UncataloguedScopePanelProps {
  readonly items: readonly UncataloguedItem[];
  readonly currency: string;
  /**
   * The cost headings an item can be filed under. Defaults to the full set —
   * it is a fixed domain list, not plan data — but stays a prop so a caller
   * with a narrower chart of accounts can pass its own.
   */
  readonly capabilities?: readonly EventCapability[];
  readonly onResolve: (itemId: string, payload: ResolveUncataloguedPayload) => void;
  readonly isResolving: boolean;
  /** No handler wired — show decisions, offer no controls. */
  readonly readOnly?: boolean;
  /** Whether acting here will send an already-approved estimate back to draft. */
  readonly reopensEstimate?: boolean;
}

function formatAmount(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  return formatCurrencyBase(amount, currency);
}

/**
 * Scope the brief called for that the catalog has no service to deliver.
 *
 * This money already counts toward the estimated total — leaving it out would
 * under-report the event — so the panel exists to close the gap rather than to
 * disclose a rounding error.
 *
 * There is one way to close it: give the item a cost heading, which makes it a
 * budget line of its own. Every other line on this estimate carries exactly one
 * heading and nothing else, so an item filed this way imports into the budget
 * by the same path as the rest — no special case. Pointing its money at a
 * service already on the estimate used to be offered as a second way out, and
 * it was a category error — Interpretation Services is not AV Production, and
 * funding one "by" the other merged two services into one line and then lost
 * the money at import.
 *
 * The heading used to be asked for indirectly, by picking the workstream that
 * delivers the item and letting the server derive the heading from it. That
 * read well but could not work here: workstreams are Coordination-stage lanes
 * that do not exist yet while the estimate is being accepted at Concept, so the
 * dropdown was always empty and no item could be resolved at all. The heading
 * is also the only part of that choice the budget ever stored — the lane was
 * discarded at import — so asking for it directly removes an indirection
 * without losing anything.
 *
 * Until every item is decided the estimate cannot be accepted.
 */
export function UncataloguedScopePanel({
  items,
  currency,
  capabilities = EVENT_CAPABILITIES,
  onResolve,
  isResolving,
  readOnly = false,
  reopensEstimate = false,
}: UncataloguedScopePanelProps) {
  if (items.length === 0) return null;

  const unresolved = items.filter((item) => !isResolvedItem(item));

  return (
    <section className="rounded-lg border border-warning bg-warning-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Icon name="AlertTriangle" size={14} />
            Scope with no catalog service
          </h3>
          <p className="mt-1 text-xs text-ink-4">
            This spend is counted in the estimate total. Give each item a cost
            heading and it gets its own budget line, like every other line here.
          </p>
          {reopensEstimate && unresolved.length > 0 && !readOnly ? (
            <p className="mt-1 text-xs font-medium text-warning">
              Deciding an item on an accepted estimate sends it back to draft for
              re-acceptance, and is blocked entirely once the client has locked
              the concept — reopen it for amendment first.
            </p>
          ) : null}
        </div>
        <Badge variant={unresolved.length > 0 ? "warning" : "success"}>
          {unresolved.length > 0
            ? `${unresolved.length} to resolve`
            : "All resolved"}
        </Badge>
      </div>

      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-lg border border-rule bg-paper p-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-ink">{item.label}</span>
              <span className="text-sm font-semibold tabular-nums text-ink">
                {formatAmount(item.estimatedAmount, currency)}
              </span>
            </div>
            {item.rationale ? (
              <p className="mt-0.5 text-xs text-ink-5">{item.rationale}</p>
            ) : null}
            {item.justifyingSection ? (
              <p className="mt-0.5 text-xs text-ink-5">
                From <span className="font-medium">{item.justifyingSection}</span>
              </p>
            ) : null}

            {!isResolvedItem(item) && !readOnly ? (
              <ItemResolver
                capabilities={capabilities}
                isResolving={isResolving}
                onResolve={(payload) => onResolve(item.id, payload)}
              />
            ) : (
              <ResolvedNote item={item} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Whether this item has a decision the budget can act on.
 *
 * Mirrors the backend's rule exactly, including that the retired MAPPED value
 * still counts. Its mechanism was withdrawn, not the planner's decision.
 */
function isResolvedItem(item: UncataloguedItem): boolean {
  return item.resolution !== "UNRESOLVED";
}

/** What was decided, once an item is no longer outstanding. */
function ResolvedNote({ item }: { readonly item: UncataloguedItem }) {
  if (!isResolvedItem(item)) {
    return <p className="mt-2 text-xs text-warning">Awaiting a decision.</p>;
  }
  // A pre-2026-07-26 item names a service rather than a lane. It no longer
  // funds from that service — it imports as its own line, in that service's
  // lane — so say what will happen rather than repeating the retired wording.
  if (item.resolution === "MAPPED") {
    return (
      <p className="mt-2 text-xs text-ink-4">
        Its own budget line, in the same workstream as{" "}
        <span className="font-medium text-ink">{item.mappedSlug}</span>
      </p>
    );
  }
  // Its own budget line, filed under the heading the planner chose. An item
  // resolved before the heading was asked for directly carries a lane instead,
  // so it is shown as the trailing note it now is rather than as the headline.
  return (
    <p className="mt-2 text-xs text-ink-4">
      Its own budget line under{" "}
      <span className="font-medium text-ink">
        {capabilityLabel(item.oneOffCapability)}
      </span>
      {item.oneOffWorkstream ? <> · from {item.oneOffWorkstream}</> : null}
    </p>
  );
}

/**
 * The one way out: give the item a cost heading, which makes it a budget line
 * of its own. It is never less structured than a catalog service's line — only
 * less reusable, since the catalog does not carry the service.
 *
 * The heading is the only choice, and it is the one the budget actually keeps.
 * The alternative — asking which workstream delivers the item and deriving the
 * heading from that lane — reads more naturally but depends on the plan's lanes
 * already existing, which they do not at the Concept stage where this panel
 * lives. Choosing the heading directly is the same decision one step shorter.
 */
function ItemResolver({
  capabilities,
  onResolve,
  isResolving,
}: {
  readonly capabilities: readonly EventCapability[];
  readonly onResolve: (payload: ResolveUncataloguedPayload) => void;
  readonly isResolving: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [capability, setCapability] = useState("");

  if (!open) {
    return (
      <div className="mt-2">
        <Button
          disabled={isResolving}
          size="sm"
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
        >
          Add as a service
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Select value={capability} onValueChange={setCapability}>
        <SelectTrigger className="w-56 text-sm">
          <SelectValue placeholder="Which cost heading?" />
        </SelectTrigger>
        <SelectContent>
          {capabilities.map((heading) => (
            <SelectItem key={heading} value={heading}>
              {capabilityLabel(heading)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        disabled={isResolving || capability === ""}
        size="sm"
        type="button"
        variant="primary"
        onClick={() =>
          onResolve({
            resolution: "ONE_OFF",
            oneOffCapability: capability as EventCapability,
          })
        }
      >
        Confirm
      </Button>
      <Button size="sm" type="button" variant="ghost" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </div>
  );
}
