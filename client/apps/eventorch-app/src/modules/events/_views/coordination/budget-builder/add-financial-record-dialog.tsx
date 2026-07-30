"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { useState } from "react";
import { useAppendPackageLedgerEntryMutation } from "../../../hooks/use-corporate-plan";
import type { DeliveryPackage } from "../../../types/coordination-commercial";

export type FinancialRecordKind = "invoice" | "payment";

interface AddFinancialRecordDialogProps {
  readonly eventId: string;
  readonly kind: FinancialRecordKind | null;
  readonly packages: readonly DeliveryPackage[];
  readonly onOpenChange: (open: boolean) => void;
}

/** Records invoices and payments in the event budget instead of the package planner. */
export function AddFinancialRecordDialog({
  eventId,
  kind,
  packages,
  onOpenChange,
}: AddFinancialRecordDialogProps) {
  const appendEntry = useAppendPackageLedgerEntryMutation(eventId);
  const [packageId, setPackageId] = useState<string | undefined>();
  const [engagementId, setEngagementId] = useState<string | undefined>();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const selectedPackage = packages.find((item) => item.id === packageId);

  /** Records one actual financial event and clears the form after success. */
  function submit() {
    if (!kind || !packageId) return;
    appendEntry.mutate(
      {
        packageId,
        serviceEngagementId: engagementId,
        entryType: kind === "invoice" ? "INVOICE" : "PAYMENT",
        status: "POSTED",
        amount: Number(amount),
        reference: reference || undefined,
        description: description || undefined,
        effectiveDate: date || undefined,
      },
      {
        onSuccess: () => {
          setPackageId(undefined);
          setEngagementId(undefined);
          setAmount("");
          setReference("");
          setDescription("");
          setDate("");
          onOpenChange(false);
        },
      },
    );
  }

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
              appendEntry.isPending ||
              !packageId ||
              !amount ||
              Number(amount) <= 0
            }
            isLoading={appendEntry.isPending}
            onClick={submit}
          >
            {appendEntry.isPending
              ? "Saving…"
              : kind === "invoice"
                ? "Add invoice"
                : "Record payment"}
          </MainButton>
        </div>
      }
      open={kind !== null}
      title={kind === "invoice" ? "Add vendor invoice" : "Record payment made"}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Delivery package</Label>
          <Select
            value={packageId}
            onValueChange={(value) => {
              setPackageId(value);
              setEngagementId(undefined);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose the package being charged" />
            </SelectTrigger>
            <SelectContent>
              {packages.map((deliveryPackage) => (
                <SelectItem key={deliveryPackage.id} value={deliveryPackage.id}>
                  {deliveryPackage.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {selectedPackage?.serviceEngagements.length ? (
          <div className="space-y-2">
            <Label>Related provider service</Label>
            <Select value={engagementId} onValueChange={setEngagementId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose the provider service" />
              </SelectTrigger>
              <SelectContent>
                {selectedPackage.serviceEngagements.map((engagement) => (
                  <SelectItem key={engagement.id} value={engagement.id}>
                    {engagement.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="financial-record-amount">Amount</Label>
            <Input
              id="financial-record-amount"
              min="0"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>
              {kind === "invoice" ? "Invoice date" : "Payment date"}
            </Label>
            <DatePicker
              placeholder={
                kind === "invoice"
                  ? "Select invoice date"
                  : "Select payment date"
              }
              value={date}
              onChange={setDate}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="financial-record-reference">
            {kind === "invoice" ? "Invoice number" : "Payment reference"}
          </Label>
          <Input
            id="financial-record-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="financial-record-description">Notes</Label>
          <Textarea
            id="financial-record-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
      </div>
    </AppDialog>
  );
}
