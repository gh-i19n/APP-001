"use client";

import { useAppendPackageLedgerEntryMutation } from "@/features/delivery-packages/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  CommercialLedgerEntry,
  DeliveryPackage,
} from "@eventorch/api/contracts/coordination-commercial";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

export type FinancialRecordKind = "invoice" | "payment";

interface AddFinancialRecordDialogProps {
  readonly eventId: string;
  readonly kind: FinancialRecordKind | null;
  readonly packages: readonly DeliveryPackage[];
  readonly ledgerEntries: readonly CommercialLedgerEntry[];
  readonly onOpenChange: (open: boolean) => void;
}

/** Records invoices and payments in the event budget instead of the package planner. */
export function AddFinancialRecordDialog({
  eventId,
  kind,
  packages,
  ledgerEntries,
  onOpenChange,
}: AddFinancialRecordDialogProps) {
  const appendEntry = useAppendPackageLedgerEntryMutation(eventId);
  const [packageId, setPackageId] = useState<string | undefined>();
  const [engagementId, setEngagementId] = useState<string | undefined>();
  const [parentEntryId, setParentEntryId] = useState<string | undefined>();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const selectedPackage = packages.find((item) => item.id === packageId);
  const commitmentByServiceId = new Map(
    ledgerEntries
      .filter(
        (entry) =>
          entry.entryType === "COMMITMENT" &&
          (entry.status === "APPROVED" || entry.status === "POSTED") &&
          entry.serviceEngagementId !== null,
      )
      .map((entry) => [entry.serviceEngagementId!, entry] as const),
  );
  const eligibleServices =
    selectedPackage?.serviceEngagements.filter((engagement) =>
      commitmentByServiceId.has(engagement.id),
    ) ?? [];
  const settledByInvoiceId = new Map<string, number>();
  ledgerEntries
    .filter(
      (entry) =>
        (entry.entryType === "PAYMENT" || entry.entryType === "CREDIT") &&
        (entry.status === "APPROVED" || entry.status === "POSTED") &&
        entry.parentEntryId !== null,
    )
    .forEach((entry) => {
      settledByInvoiceId.set(
        entry.parentEntryId!,
        (settledByInvoiceId.get(entry.parentEntryId!) ?? 0) + entry.amount,
      );
    });
  const payableInvoices = ledgerEntries.filter(
    (entry) =>
      entry.entryType === "INVOICE" &&
      (entry.status === "APPROVED" || entry.status === "POSTED") &&
      entry.amount - (settledByInvoiceId.get(entry.id) ?? 0) > 0,
  );
  const selectedInvoice = payableInvoices.find(
    (entry) => entry.id === parentEntryId,
  );
  const selectedInvoiceBalance = selectedInvoice
    ? selectedInvoice.amount - (settledByInvoiceId.get(selectedInvoice.id) ?? 0)
    : undefined;

  function resetForm() {
    setPackageId(undefined);
    setEngagementId(undefined);
    setParentEntryId(undefined);
    setAmount("");
    setReference("");
    setDescription("");
    setDate("");
  }

  /** Records one actual financial event and clears the form after success. */
  function submit() {
    if (!kind || !packageId) return;
    appendEntry.mutate(
      {
        packageId,
        serviceEngagementId: engagementId,
        parentEntryId,
        entryType: kind === "invoice" ? "INVOICE" : "PAYMENT",
        status: "POSTED",
        amount: Number(amount),
        reference: reference || undefined,
        description: description || undefined,
        effectiveDate: date || undefined,
      },
      {
        onSuccess: () => {
          resetForm();
          onOpenChange(false);
          feedback.success(
            kind === "invoice" ? "Invoice recorded" : "Payment recorded",
          );
        },
        onError: (error) =>
          feedback.error(
            error,
            kind === "invoice"
              ? "Unable to record the invoice."
              : "Unable to record the payment.",
          ),
      },
    );
  }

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
              appendEntry.isPending ||
              !packageId ||
              !parentEntryId ||
              (kind === "invoice" && !engagementId) ||
              !reference.trim() ||
              !date ||
              !amount ||
              Number(amount) <= 0 ||
              (kind === "payment" &&
                selectedInvoiceBalance !== undefined &&
                Number(amount) > selectedInvoiceBalance)
            }
            isLoading={appendEntry.isPending}
            onClick={submit}
          >
            {appendEntry.isPending
              ? "Saving…"
              : kind === "invoice"
                ? "Add invoice"
                : "Record payment"}
          </ActionButton>
        </div>
      }
      open={kind !== null}
      title={kind === "invoice" ? "Add vendor invoice" : "Record payment made"}
      onOpenChange={(open) => {
        if (!open) resetForm();
        onOpenChange(open);
      }}
    >
      <div className="space-y-4">
        {kind === "invoice" ? (
          <FormControl>
            <FormControlLabel>Delivery package</FormControlLabel>
            <SelectControl
              value={packageId ?? ""}
              onValueChange={(value) => {
                setPackageId(value);
                setEngagementId(undefined);
                setParentEntryId(undefined);
              }}
            >
              <SelectControlTrigger>
                <SelectControlValue placeholder="Choose the package being charged" />
              </SelectControlTrigger>
              <SelectControlContent>
                {packages.map((deliveryPackage) => (
                  <SelectControlItem
                    key={deliveryPackage.id}
                    value={deliveryPackage.id}
                  >
                    {deliveryPackage.name}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
        ) : (
          <FormControl>
            <FormControlLabel>Approved invoice to settle</FormControlLabel>
            <SelectControl
              value={parentEntryId ?? ""}
              onValueChange={(value) => {
                const invoice = payableInvoices.find(
                  (entry) => entry.id === value,
                );
                setParentEntryId(value);
                setPackageId(invoice?.deliveryPackageId);
                setEngagementId(invoice?.serviceEngagementId ?? undefined);
              }}
            >
              <SelectControlTrigger>
                <SelectControlValue placeholder="Choose the approved invoice" />
              </SelectControlTrigger>
              <SelectControlContent>
                {payableInvoices.map((invoice) => {
                  const invoicePackage = packages.find(
                    (item) => item.id === invoice.deliveryPackageId,
                  );
                  return (
                    <SelectControlItem key={invoice.id} value={invoice.id}>
                      {`${invoice.reference ?? "Invoice"} · ${invoicePackage?.name ?? "Package"} · ${invoice.amount - (settledByInvoiceId.get(invoice.id) ?? 0)} remaining`}
                    </SelectControlItem>
                  );
                })}
              </SelectControlContent>
            </SelectControl>
            {payableInvoices.length === 0 ? (
              <p className="m-0 text-xs text-foreground-muted">
                No approved invoice has an outstanding balance.
              </p>
            ) : null}
          </FormControl>
        )}
        {kind === "invoice" && selectedPackage ? (
          <FormControl>
            <FormControlLabel>Approved provider commitment</FormControlLabel>
            <SelectControl
              value={engagementId ?? ""}
              onValueChange={(value) => {
                setEngagementId(value);
                setParentEntryId(commitmentByServiceId.get(value)?.id);
              }}
            >
              <SelectControlTrigger>
                <SelectControlValue placeholder="Choose the service commitment" />
              </SelectControlTrigger>
              <SelectControlContent>
                {eligibleServices.map((engagement) => (
                  <SelectControlItem key={engagement.id} value={engagement.id}>
                    {engagement.name}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
            {eligibleServices.length === 0 ? (
              <p className="m-0 text-xs text-foreground-muted">
                An invoice needs an approved provider commitment in this
                package.
              </p>
            ) : null}
          </FormControl>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormControl>
            <FormControlLabel htmlFor="financial-record-amount">
              Amount
            </FormControlLabel>
            <TextInput
              id="financial-record-amount"
              max={kind === "payment" ? selectedInvoiceBalance : undefined}
              min="0"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </FormControl>
          <FormControl>
            <FormControlLabel>
              {kind === "invoice" ? "Invoice date" : "Payment date"} *
            </FormControlLabel>
            <DatePicker
              placeholder={
                kind === "invoice"
                  ? "Select invoice date"
                  : "Select payment date"
              }
              value={date}
              onChange={setDate}
            />
          </FormControl>
        </div>
        <FormControl>
          <FormControlLabel htmlFor="financial-record-reference">
            {kind === "invoice" ? "Invoice number" : "Payment reference"} *
          </FormControlLabel>
          <TextInput
            id="financial-record-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="financial-record-description">
            Notes
          </FormControlLabel>
          <TextAreaInput
            id="financial-record-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </FormControl>
      </div>
    </AppDialog>
  );
}
