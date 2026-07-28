"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AddBudgetLinePayload } from "../../../types/budget";
import type { EventCapability } from "../../../types/corporate-planning";
import {
  CAPABILITY_LABELS,
  EVENT_CAPABILITIES,
  categoryForCapability,
} from "./budget-categories";

const NO_CAPABILITY = "NONE";

interface AddLineFormProperties {
  readonly onAdd: (payload: AddBudgetLinePayload) => Promise<unknown>;
  readonly isPending?: boolean;
}

export function AddLineForm({
  onAdd,
  isPending = false,
}: AddLineFormProperties) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [capability, setCapability] = useState<string>(NO_CAPABILITY);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setLabel("");
    setAmount("");
    setCapability(NO_CAPABILITY);
    setError(null);
  }

  // Reset and close only once the server accepts the line — a failed save
  // keeps the form open with the error, instead of silently discarding input.
  async function submit() {
    const trimmed = label.trim();
    if (!trimmed) return;
    const parsed = parseFloat(amount.replace(/,/g, ""));
    setError(null);
    try {
      const chosen =
        capability === NO_CAPABILITY ? null : (capability as EventCapability);
      await onAdd({
        label: trimmed,
        // Derived, never typed. The form used to offer a free-text Category
        // beside the Capability select, showing the same nine headings in
        // different casing — so typing "Venue & production" next to a capability
        // reading "Venue & production" silently created a second heading that
        // rollups then grouped separately.
        category: categoryForCapability(chosen),
        capabilityType: chosen,
        allocatedAmount: Number.isFinite(parsed) ? parsed : 0,
      });
      reset();
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add the budget line.",
      );
    }
  }

  function cancel() {
    reset();
    setOpen(false);
  }

  if (!open) {
    return (
      <Button
        className="flex w-full items-center gap-2 bg-accent-tint rounded-lg border border-dashed border-rule px-3 py-2.5 text-sm text-ink-4 transition-colors hover:border-accent/40 hover:bg-accent-tint hover:text-accent"
        type="button"
        variant="ghost"
        onClick={() => setOpen(true)}
      >
        <Icon name="Plus" size={14} />
        Add budget line
      </Button>
    );
  }

  return (
    <div className="rounded-lg border border-accent/30 bg-accent-tint px-3 py-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          autoFocus
          className="h-8 flex-1 text-sm"
          placeholder="Line label (e.g. Venue hire)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void submit();
            if (e.key === "Escape") cancel();
          }}
        />
        <Select value={capability} onValueChange={setCapability}>
          <SelectTrigger className="h-8 text-sm sm:w-52">
            <SelectValue placeholder="Capability" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_CAPABILITY}>No capability</SelectItem>
            {EVENT_CAPABILITIES.map((value) => (
              <SelectItem key={value} value={value}>
                {CAPABILITY_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          className="h-8 text-right text-sm sm:w-28"
          placeholder="Amount"
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void submit();
            if (e.key === "Escape") cancel();
          }}
        />
        <div className="flex shrink-0 items-center gap-2">
          <Button
            disabled={isPending || !label.trim()}
            size="sm"
            variant="primary"
            onClick={() => void submit()}
          >
            Add
          </Button>
          <Button size="sm" variant="ghost" onClick={cancel}>
            Cancel
          </Button>
        </div>
      </div>
      {error ? <p className="mt-1.5 text-xs text-danger">{error}</p> : null}
    </div>
  );
}
