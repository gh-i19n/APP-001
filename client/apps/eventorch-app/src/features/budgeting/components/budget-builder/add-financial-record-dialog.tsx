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
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Textarea } from "@eventorch/ui/primitives/textarea";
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
          <Field>
            <FieldLabel>Delivery package</FieldLabel>
            <Select
              value={packageId ?? ""}
              onValueChange={(value) => {
                setPackageId(value);
                setEngagementId(undefined);
                setParentEntryId(undefined);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose the package being charged" />
              </SelectTrigger>
              <SelectContent>
                {packages.map((deliveryPackage) => (
                  <SelectItem
                    key={deliveryPackage.id}
                    value={deliveryPackage.id}
                  >
                    {deliveryPackage.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <Field>
            <FieldLabel>Approved invoice to settle</FieldLabel>
            <Select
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
              <SelectTrigger>
                <SelectValue placeholder="Choose the approved invoice" />
              </SelectTrigger>
              <SelectContent>
                {payableInvoices.map((invoice) => {
                  const invoicePackage = packages.find(
                    (item) => item.id === invoice.deliveryPackageId,
                  );
                  return (
                    <SelectItem key={invoice.id} value={invoice.id}>
                      {`${invoice.reference ?? "Invoice"} · ${invoicePackage?.name ?? "Package"} · ${invoice.amount - (settledByInvoiceId.get(invoice.id) ?? 0)} remaining`}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {payableInvoices.length === 0 ? (
              <p className="m-0 text-xs text-foreground-muted">
                No approved invoice has an outstanding balance.
              </p>
            ) : null}
          </Field>
        )}
        {kind === "invoice" && selectedPackage ? (
          <Field>
            <FieldLabel>Approved provider commitment</FieldLabel>
            <Select
              value={engagementId ?? ""}
              onValueChange={(value) => {
                setEngagementId(value);
                setParentEntryId(commitmentByServiceId.get(value)?.id);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose the service commitment" />
              </SelectTrigger>
              <SelectContent>
                {eligibleServices.map((engagement) => (
                  <SelectItem key={engagement.id} value={engagement.id}>
                    {engagement.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {eligibleServices.length === 0 ? (
              <p className="m-0 text-xs text-foreground-muted">
                An invoice needs an approved provider commitment in this
                package.
              </p>
            ) : null}
          </Field>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="financial-record-amount">Amount</FieldLabel>
            <Input
              id="financial-record-amount"
              max={kind === "payment" ? selectedInvoiceBalance : undefined}
              min="0"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>
              {kind === "invoice" ? "Invoice date" : "Payment date"} *
            </FieldLabel>
            <DatePicker
              placeholder={
                kind === "invoice"
                  ? "Select invoice date"
                  : "Select payment date"
              }
              value={date}
              onChange={setDate}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="financial-record-reference">
            {kind === "invoice" ? "Invoice number" : "Payment reference"} *
          </FieldLabel>
          <Input
            id="financial-record-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="financial-record-description">Notes</FieldLabel>
          <Textarea
            id="financial-record-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
      </div>
    </AppDialog>
  );
}
