"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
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
          <MainButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </MainButton>
          <MainButton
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
          </MainButton>
        </div>
      }
      open={open}
      title={`Record ${vendorName}'s proposal`}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-2">
            <Label htmlFor="proposal-currency">Currency</Label>
            <Input
              id="proposal-currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            />
          </div>
          <div className="col-span-2 space-y-2">
            <Label htmlFor="proposal-amount">Quoted amount</Label>
            <Input
              id="proposal-amount"
              min="0"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="proposal-summary">
            What will this vendor deliver?
          </Label>
          <Textarea
            id="proposal-summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="proposal-terms">Commercial terms</Label>
          <Textarea
            id="proposal-terms"
            value={terms}
            onChange={(event) => setTerms(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Quote valid until</Label>
          <DatePicker
            placeholder="Select validity date"
            value={validUntil}
            onChange={setValidUntil}
          />
        </div>
      </div>
    </AppDialog>
  );
}
