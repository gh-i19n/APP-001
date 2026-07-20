"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import { useBudget } from "../../../hooks/use-budget";
import {
  useLinkServiceToBudgetLine,
  useUnlinkServiceFromBudgetLine,
} from "../../../hooks/use-budget";

const NOT_LINKED = "NOT_LINKED";

interface ServiceBudgetLinkPanelProps {
  readonly eventId: string;
  readonly serviceId: string;
  readonly budgetLineId: string | null;
}

/**
 * Links a service to the budget line its commitments should roll up into.
 * An unlinked service still gets a zero-allocation line auto-created when a
 * vendor quote is accepted, but linking up-front keeps the budget structured
 * and satisfies the "critical services are budgeted" readiness check.
 */
export function ServiceBudgetLinkPanel({
  eventId,
  serviceId,
  budgetLineId,
}: ServiceBudgetLinkPanelProps) {
  const { data: budget } = useBudget(eventId);
  const link = useLinkServiceToBudgetLine(eventId);
  const unlink = useUnlinkServiceFromBudgetLine(eventId);
  const isPending = link.isPending || unlink.isPending;

  if (!budget || budget.lines.length === 0) {
    return null;
  }

  const linkedLine = budget.lines.find((line) => line.id === budgetLineId);

  function handleChange(value: string) {
    if (value === NOT_LINKED) {
      unlink.mutate(serviceId);
      return;
    }
    link.mutate({ serviceId, budgetLineId: value });
  }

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
            {budget.lines.map((line) => (
              <SelectItem key={line.id} value={line.id}>
                {line.label} ·{" "}
                {formatCurrency(line.allocatedAmount, budget.currency)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
