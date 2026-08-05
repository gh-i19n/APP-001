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
import { CAPABILITY_LABELS } from "../../../types/corporate-planning";
import type { EventCapability } from "../../../types/corporate-planning";
import type { BudgetLineDto } from "../../../types/budget";

const NOT_LINKED = "NOT_LINKED";

interface ServiceBudgetLinkPanelProps {
  readonly eventId: string;
  readonly serviceId: string;
  /** The capability this service reports under. */
  readonly serviceCapability: EventCapability | null;
  readonly budgetLineId: string | null;
}

/**
 * Links a service to the budget line its commitments should roll up into.
 *
 * A budget line belongs to exactly one control account, and the server refuses
 * to fund a service from a line budgeted under a different capability — that
 * rule is what makes an overrun attributable to someone. This panel therefore
 * shows lines grouped by whether they can legally fund *this* service, with the
 * owning capability named on every option, so the planner can see the
 * relationship instead of guessing which of a flat list of labels is right.
 *
 * The lane-code normalisation this used to need is gone: both the line and the
 * service now carry the same capability enum, so membership is a direct match.
 *
 * The server stays the authority: the grouping here is a display affordance,
 * and a rejected link now surfaces the server's own explanation rather than
 * failing silently.
 */
export function ServiceBudgetLinkPanel({
  eventId,
  serviceId,
  serviceCapability,
  budgetLineId,
}: ServiceBudgetLinkPanelProps) {
  const { data: budget } = useBudget(eventId);
  const link = useLinkServiceToBudgetLine(eventId);
  const unlink = useUnlinkServiceFromBudgetLine(eventId);
  const isPending = link.isPending || unlink.isPending;

  if (!budget || budget.lines.length === 0) {
    return null;
  }

  // A line with no capability yet can fund anything — that is the undecomposed
  // state the planning package describes, not a violation. Mirrors the
  // server's own early return in `assertSameControlAccount`.
  function isFundable(line: BudgetLineDto): boolean {
    if (line.capabilityType === null) return true;
    if (!serviceCapability) return true;
    return line.capabilityType === serviceCapability;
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
    const heading = line.capabilityType
      ? CAPABILITY_LABELS[line.capabilityType]
      : null;
    const amount = formatCurrency(line.allocatedAmount, budget!.currency);
    return heading
      ? `${line.label} · ${amount} · ${heading}`
      : `${line.label} · ${amount}`;
  }

  const error = link.error ?? unlink.error;

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center gap-2">
        <Icon className="text-foreground-muted" name="Wallet" size={14} />
        <h3 className="text-sm font-semibold text-foreground">Budget line</h3>
      </div>
      <p className="mt-1 text-xs text-foreground-muted">
        {linkedLine
          ? "Commitments and invoices for this service roll up into this line."
          : "Not linked — accepted quotes will create an unallocated line."}
      </p>
      {serviceCapability ? (
        <p className="mt-1 text-xs text-foreground-muted">
          Reports under {CAPABILITY_LABELS[serviceCapability]} — it can only be
          funded from a line budgeted to the same capability.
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
                  {serviceCapability
                    ? `Fundable from ${CAPABILITY_LABELS[serviceCapability]}`
                    : "Available lines"}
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
                <SelectLabel>Budgeted to other capabilities</SelectLabel>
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
