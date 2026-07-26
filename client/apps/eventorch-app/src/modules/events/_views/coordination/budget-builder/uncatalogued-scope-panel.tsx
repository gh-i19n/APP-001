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

/** A catalog service this money could be mapped onto instead. */
export interface MappableService {
  readonly slug: string;
  readonly label: string;
}

/** A lane a one-off service can report into. */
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
  readonly mappableServices: readonly MappableService[];
  readonly workstreams: readonly SelectableWorkstream[];
  readonly onResolve: (itemId: string, payload: ResolveUncataloguedPayload) => void;
  readonly isResolving: boolean;
  /** Resolved estimates are read-only — show decisions, offer no controls. */
  readonly readOnly?: boolean;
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
 * disclose a rounding error. Each item is either mapped onto a service that is
 * already on the estimate, or accepted as a one-off for this event with a lane
 * and a cost heading, so its money still has an accountable owner. Until every
 * item is decided the estimate cannot be accepted.
 */
export function UncataloguedScopePanel({
  items,
  currency,
  mappableServices,
  workstreams,
  onResolve,
  isResolving,
  readOnly = false,
}: UncataloguedScopePanelProps) {
  if (items.length === 0) return null;

  const unresolved = items.filter((item) => item.resolution === "UNRESOLVED");

  return (
    <section className="rounded-lg border border-warning bg-warning-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Icon name="AlertTriangle" size={14} />
            Scope with no catalog service
          </h3>
          <p className="mt-1 text-xs text-ink-4">
            This spend is counted in the estimate total. Decide where each item
            belongs before the estimate can be accepted.
          </p>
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

            {item.resolution === "UNRESOLVED" && !readOnly ? (
              <ItemResolver
                isResolving={isResolving}
                mappableServices={mappableServices}
                workstreams={workstreams}
                onResolve={(payload) => onResolve(item.id, payload)}
              />
            ) : (
              <ResolvedNote item={item} mappableServices={mappableServices} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What was decided, once an item is no longer outstanding. */
function ResolvedNote({
  item,
  mappableServices,
}: {
  readonly item: UncataloguedItem;
  readonly mappableServices: readonly MappableService[];
}) {
  if (item.resolution === "UNRESOLVED") {
    return (
      <p className="mt-2 text-xs text-warning">Awaiting a decision.</p>
    );
  }
  if (item.resolution === "MAPPED") {
    const target = mappableServices.find(
      (service) => service.slug === item.mappedSlug,
    );
    return (
      <p className="mt-2 text-xs text-ink-4">
        Funded by{" "}
        <span className="font-medium text-ink">
          {target?.label ?? item.mappedSlug}
        </span>
      </p>
    );
  }
  return (
    <p className="mt-2 text-xs text-ink-4">
      One-off service in{" "}
      <span className="font-medium text-ink">{item.oneOffWorkstream}</span>
      {item.oneOffCapability ? (
        <> · {capabilityLabel(item.oneOffCapability)}</>
      ) : null}
    </p>
  );
}

/**
 * The two ways out: point the money at a service already on the estimate, or
 * accept it as a one-off. A one-off demands a lane and a heading — it is never
 * less structured than a catalog service, only less reusable.
 */
function ItemResolver({
  mappableServices,
  workstreams,
  onResolve,
  isResolving,
}: {
  readonly mappableServices: readonly MappableService[];
  readonly workstreams: readonly SelectableWorkstream[];
  readonly onResolve: (payload: ResolveUncataloguedPayload) => void;
  readonly isResolving: boolean;
}) {
  const [mode, setMode] = useState<"none" | "map" | "oneOff">("none");
  const [slug, setSlug] = useState("");
  const [workstream, setWorkstream] = useState("");
  const [capability, setCapability] = useState<EventCapability | "">("");

  if (mode === "none") {
    return (
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          disabled={isResolving || mappableServices.length === 0}
          size="sm"
          type="button"
          variant="outline"
          onClick={() => setMode("map")}
        >
          Map to a service
        </Button>
        <Button
          disabled={isResolving}
          size="sm"
          type="button"
          variant="outline"
          onClick={() => setMode("oneOff")}
        >
          Accept as one-off
        </Button>
      </div>
    );
  }

  if (mode === "map") {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Select value={slug} onValueChange={setSlug}>
          <SelectTrigger className="w-64 text-sm">
            <SelectValue placeholder="Which service funds this?" />
          </SelectTrigger>
          <SelectContent>
            {mappableServices.map((service) => (
              <SelectItem key={service.slug} value={service.slug}>
                {service.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          disabled={isResolving || slug === ""}
          size="sm"
          type="button"
          variant="primary"
          onClick={() => onResolve({ resolution: "MAPPED", mappedSlug: slug })}
        >
          Confirm
        </Button>
        <Button size="sm" type="button" variant="ghost" onClick={() => setMode("none")}>
          Cancel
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
      <Button size="sm" type="button" variant="ghost" onClick={() => setMode("none")}>
        Cancel
      </Button>
    </div>
  );
}
