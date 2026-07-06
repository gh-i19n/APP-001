"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AddBudgetLinePayload } from "../../../types/budget";

interface AddLineFormProperties {
  readonly onAdd: (payload: AddBudgetLinePayload) => void;
  readonly isPending?: boolean;
}

export function AddLineForm({
  onAdd,
  isPending = false,
}: AddLineFormProperties) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");

  function submit() {
    const trimmed = label.trim();
    if (!trimmed) return;
    const parsed = parseFloat(amount.replace(/,/g, ""));
    onAdd({
      label: trimmed,
      allocatedAmount: Number.isFinite(parsed) ? parsed : 0,
    });
    setLabel("");
    setAmount("");
    setOpen(false);
  }

  function cancel() {
    setLabel("");
    setAmount("");
    setOpen(false);
  }

  if (!open) {
    return (
      <Button
        className="flex w-full items-center gap-2 rounded-lg border border-dashed border-rule px-3 py-2.5 text-sm text-ink-4 transition-colors hover:border-accent/40 hover:bg-accent-tint hover:text-accent"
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
    <div className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-tint px-3 py-2.5">
      <Input
        autoFocus
        className="h-8 flex-1 text-sm"
        placeholder="Line label (e.g. Venue hire)"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") cancel();
        }}
      />
      <Input
        className="h-8 w-28 text-right text-sm"
        placeholder="Amount"
        type="number"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") cancel();
        }}
      />
      <Button
        disabled={isPending || !label.trim()}
        size="sm"
        variant="primary"
        onClick={submit}
      >
        Add
      </Button>
      <Button size="sm" variant="ghost" onClick={cancel}>
        Cancel
      </Button>
    </div>
  );
}
