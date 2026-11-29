"use client";

import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

interface RecordRfpProposalDialogProps {
  readonly open: boolean;
  readonly vendorName: string;
  readonly isPending: boolean;
  /** The event's own currency, so a quote defaults to it rather than a fixed code. */
  readonly defaultCurrency?: string;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (input: {
    readonly amount: number;
    readonly currency: string;
    readonly deliverySummary: string;
    readonly terms?: string;
    readonly validUntil?: string;
  }) => void;
}

/** Records the commercial response received from one invited vendor. */
export function RecordRfpProposalDialog({
  open,
  vendorName,
  isPending,
  defaultCurrency = "USD",
  onOpenChange,
  onSubmit,
}: RecordRfpProposalDialogProps) {
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [summary, setSummary] = useState("");
  const [terms, setTerms] = useState("");
  const [validUntil, setValidUntil] = useState("");

  return (
    <AppDialog
      className="sm:max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            isDisabled={
              isPending ||
              !amount ||
              Number(amount) <= 0 ||
              !currency.trim() ||
              !summary.trim()
            }
            isLoading={isPending}
            onClick={() =>
              onSubmit({
                amount: Number(amount),
                currency,
                deliverySummary: summary,
                terms: terms || undefined,
                validUntil: validUntil || undefined,
              })
            }
          >
            {isPending ? "Recording…" : "Record proposal"}
          </ActionButton>
        </div>
      }
      open={open}
      title={`Record ${vendorName}'s proposal`}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <FormControl>
            <FormControlLabel htmlFor="proposal-currency">Currency</FormControlLabel>
            <TextInput
              id="proposal-currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            />
          </FormControl>
          <FormControl className="col-span-2 ">
            <FormControlLabel htmlFor="proposal-amount">Quoted amount</FormControlLabel>
            <TextInput
              id="proposal-amount"
              min="0"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </FormControl>
        </div>
        <FormControl>
          <FormControlLabel htmlFor="proposal-summary">
            What will this vendor deliver?
          </FormControlLabel>
          <TextAreaInput
            id="proposal-summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="proposal-terms">Commercial terms</FormControlLabel>
          <TextAreaInput
            id="proposal-terms"
            value={terms}
            onChange={(event) => setTerms(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel>Quote valid until</FormControlLabel>
          <DatePicker
            placeholder="Select validity date"
            value={validUntil}
            onChange={setValidUntil}
          />
        </FormControl>
      </div>
    </AppDialog>
  );
}
