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
import { capabilityLabel } from "./budget-categories";
import type { EventCapability } from "../../../types/corporate-planning";
import type {
  ResolveUncataloguedPayload,
  UncataloguedItem,
} from "../../../types/budget-estimate";

/** A lane an accepted service can report into. */
export interface SelectableWorkstream {
  readonly code: string;
  readonly name: string;
}

const CAPABILITIES: readonly EventCapability[] = [
  "EVENT_DEFINITION",
  "PROGRAMME_AND_EXPERIENCE",
  "VENUE_AND_PRODUCTION",
  "GUEST_MANAGEMENT",
  "HOSPITALITY_AND_TRAVEL",
  "MARKETING_AND_COMMS",
  "COMMERCIAL_AND_PROCUREMENT",
  "RISK_AND_COMPLIANCE",
  "TEAM_AND_DELIVERY",
];

interface UncataloguedScopePanelProps {
  readonly items: readonly UncataloguedItem[];
  readonly currency: string;
  readonly workstreams: readonly SelectableWorkstream[];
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
 * There is one way to close it: give the item a lane and a cost heading, which
 * makes it a service with a budget line of its own. It is scope, and on this
 * model scope becomes a service. Pointing its money at a service already on the
 * estimate used to be offered as a second way out, and it was a category error —
 * Interpretation Services is not AV Production, and funding one "by" the other
 * merged two services into one line and then lost the money at import.
 *
 * Until every item is decided the estimate cannot be accepted.
 */
export function UncataloguedScopePanel({
  items,
  currency,
  workstreams,
  onResolve,
  isResolving,
  readOnly = false,
  reopensEstimate = false,
}: UncataloguedScopePanelProps) {
  if (items.length === 0) return null;

  // An item saved under the retired MAPPED resolution needs deciding again, so
  // it counts as outstanding here exactly as the backend counts it.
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
            This spend is counted in the estimate total. Give each item a
            workstream and a cost heading and it becomes a service with its own
            budget line, like every other line here.
          </p>
          {reopensEstimate && unresolved.length > 0 && !readOnly ? (
            <p className="mt-1 text-xs font-medium text-warning">
              This estimate is accepted but still holds spend the budget cannot
              carry. Deciding these items sends it back to draft for
              re-acceptance.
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
                isResolving={isResolving}
                workstreams={workstreams}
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
 * Whether this item has become a service the budget can carry.
 *
 * Mirrors the backend's rule exactly: the retired MAPPED value does not count,
 * so a draft saved before that resolution was withdrawn shows as outstanding
 * and gets decided again rather than quietly reinterpreted.
 */
function isResolvedItem(item: UncataloguedItem): boolean {
  return item.resolution === "ONE_OFF";
}

/** What was decided, once an item is no longer outstanding. */
function ResolvedNote({ item }: { readonly item: UncataloguedItem }) {
  if (!isResolvedItem(item)) {
    return <p className="mt-2 text-xs text-warning">Awaiting a decision.</p>;
  }
  return (
    <p className="mt-2 text-xs text-ink-4">
      Service in{" "}
      <span className="font-medium text-ink">{item.oneOffWorkstream}</span>
      {item.oneOffCapability ? (
        <> · {capabilityLabel(item.oneOffCapability)}</>
      ) : null}
    </p>
  );
}

/**
 * The one way out: give the item a lane and a cost heading, which makes it a
 * service with its own budget line. It is never less structured than a catalog
 * service — only less reusable, since the catalog does not carry it.
 */
function ItemResolver({
  workstreams,
  onResolve,
  isResolving,
}: {
  readonly workstreams: readonly SelectableWorkstream[];
  readonly onResolve: (payload: ResolveUncataloguedPayload) => void;
  readonly isResolving: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [workstream, setWorkstream] = useState("");
  const [capability, setCapability] = useState<EventCapability | "">("");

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
      <Select value={workstream} onValueChange={setWorkstream}>
        <SelectTrigger className="w-56 text-sm">
          <SelectValue placeholder="Delivered by which workstream?" />
        </SelectTrigger>
        <SelectContent>
          {workstreams.map((lane) => (
            <SelectItem key={lane.code} value={lane.code}>
              {lane.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={capability}
        onValueChange={(value) => setCapability(value as EventCapability)}
      >
        <SelectTrigger className="w-56 text-sm">
          <SelectValue placeholder="Reports under which heading?" />
        </SelectTrigger>
        <SelectContent>
          {CAPABILITIES.map((value) => (
            <SelectItem key={value} value={value}>
              {capabilityLabel(value)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        disabled={isResolving || workstream === "" || capability === ""}
        size="sm"
        type="button"
        variant="primary"
        onClick={() =>
          onResolve({
            resolution: "ONE_OFF",
            oneOffWorkstream: workstream,
            oneOffCapability: capability === "" ? null : capability,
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
