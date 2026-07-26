"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import { useBudget } from "../../../hooks/use-budget";
import {
  useLinkServiceToBudgetLine,
  useUnlinkServiceFromBudgetLine,
} from "../../../hooks/use-budget";
import { useWorkstreams } from "../../../hooks/use-corporate-plan";
import type { BudgetLineDto } from "../../../types/budget";

const NOT_LINKED = "NOT_LINKED";

/**
 * Services record their lane as a code string, and the same lane may be stored
 * as `venue-and-space` or `workstream-venue-and-space` — mirrors the
 * normalisation `WorkstreamLookupPort.findWorkstreamByPlanAndCode` documents
 * on the server, so both sides resolve a service to the same lane.
 */
function normalizeWorkstreamCode(code: string | null | undefined): string {
  if (!code) return "";
  return code.trim().toLowerCase().replace(/^workstream-/, "");
}

interface ServiceBudgetLinkPanelProps {
  readonly eventId: string;
  readonly planId: string;
  readonly serviceId: string;
  /** The lane this service is delivered by, as stored on the service (a code, not an id). */
  readonly serviceWorkstreamCode: string | null;
  readonly budgetLineId: string | null;
}

/**
 * Links a service to the budget line its commitments should roll up into.
 *
 * A budget line belongs to exactly one control account (a lane), and the server
 * refuses to fund a service from a line baselined to a different lane — that
 * rule is what makes an overrun attributable to someone. This panel therefore
 * shows lines grouped by whether they can legally fund *this* service, with the
 * owning lane named on every option, so the planner can see the relationship
 * instead of guessing which of a flat list of labels is the right one.
 *
 * The server stays the authority: the grouping here is a display affordance,
 * and a rejected link now surfaces the server's own explanation rather than
 * failing silently.
 */
export function ServiceBudgetLinkPanel({
  eventId,
  planId,
  serviceId,
  serviceWorkstreamCode,
  budgetLineId,
}: ServiceBudgetLinkPanelProps) {
  const { data: budget } = useBudget(eventId);
  const { data: workstreams } = useWorkstreams(planId);
  const link = useLinkServiceToBudgetLine(eventId);
  const unlink = useUnlinkServiceFromBudgetLine(eventId);
  const isPending = link.isPending || unlink.isPending;

  if (!budget || budget.lines.length === 0) {
    return null;
  }

  const laneNameById = new Map(
    (workstreams ?? []).map((workstream) => [workstream.id, workstream.name]),
  );
  const serviceLane = (workstreams ?? []).find(
    (workstream) =>
      normalizeWorkstreamCode(workstream.workstreamCode) ===
      normalizeWorkstreamCode(serviceWorkstreamCode),
  );

  // A line with no lane yet can fund anything — that is the undecomposed
  // state the planning package describes, not a violation. Mirrors the
  // server's own early return in `assertSameControlAccount`.
  function isFundable(line: BudgetLineDto): boolean {
    if (line.workstreamId === null) return true;
    if (!serviceLane) return true;
    return line.workstreamId === serviceLane.id;
  }

  const fundable = budget.lines.filter(isFundable);
  const otherLanes = budget.lines.filter((line) => !isFundable(line));
  const linkedLine = budget.lines.find((line) => line.id === budgetLineId);

  function handleChange(value: string) {
    if (value === NOT_LINKED) {
      unlink.mutate(serviceId);
      return;
    }
    link.mutate({ serviceId, budgetLineId: value });
  }

  function lineLabel(line: BudgetLineDto): string {
    const lane = line.workstreamId ? laneNameById.get(line.workstreamId) : null;
    const amount = formatCurrency(line.allocatedAmount, budget!.currency);
    return lane ? `${line.label} · ${amount} · ${lane}` : `${line.label} · ${amount}`;
  }

  const error = link.error ?? unlink.error;

  return (
    <div className="rounded-xl border border-rule bg-eo-card p-4">
      <div className="flex items-center gap-2">
        <Icon className="text-ink-4" name="Wallet" size={14} />
        <h3 className="text-sm font-semibold text-ink">Budget line</h3>
      </div>
      <p className="mt-1 text-xs text-ink-4">
        {linkedLine
          ? "Commitments and invoices for this service roll up into this line."
          : "Not linked — accepted quotes will create an unallocated line."}
      </p>
      {serviceLane ? (
        <p className="mt-1 text-xs text-ink-5">
          Delivered by {serviceLane.name} — it can only be funded from a line in
          that lane.
        </p>
      ) : null}
      <div className="mt-2.5">
        <Select
          disabled={isPending}
          value={budgetLineId ?? NOT_LINKED}
          onValueChange={handleChange}
        >
          <SelectTrigger className="w-full text-sm">
            <SelectValue placeholder="Select a budget line" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NOT_LINKED}>Not linked</SelectItem>
            {fundable.length > 0 ? (
              <SelectGroup>
                <SelectLabel>
                  {serviceLane ? `Fundable from ${serviceLane.name}` : "Available lines"}
                </SelectLabel>
                {fundable.map((line) => (
                  <SelectItem key={line.id} value={line.id}>
                    {lineLabel(line)}
                  </SelectItem>
                ))}
              </SelectGroup>
            ) : null}
            {otherLanes.length > 0 ? (
              <SelectGroup>
                <SelectLabel>Budgeted to other workstreams</SelectLabel>
                {otherLanes.map((line) => (
                  <SelectItem key={line.id} disabled value={line.id}>
                    {lineLabel(line)}
                  </SelectItem>
                ))}
              </SelectGroup>
            ) : null}
          </SelectContent>
        </Select>
      </div>
      {error ? (
        <p className="mt-2 text-xs text-danger">
          {error instanceof Error ? error.message : "Could not update the budget link."}
        </p>
      ) : null}
    </div>
  );
}
