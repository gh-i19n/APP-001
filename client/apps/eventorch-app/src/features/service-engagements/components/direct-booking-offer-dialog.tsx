"use client";

import { useState } from "react";
import { ActionJourneyDialog } from "@eventorch/ui/components/action-journey-dialog";
import { EntryField } from "@eventorch/ui/components/entry-field";
import { RecordFacts } from "@eventorch/ui/components/record-facts";

interface BookingOffer {
  readonly providerName: string;
  readonly amount: number;
  readonly offer: File;
}
interface DirectBookingOfferDialogProps {
  readonly serviceName: string;
  readonly currency: string;
  readonly initialProvider?: string | null;
  readonly initialAmount?: number | null;
  readonly onSubmit: (offer: BookingOffer) => Promise<unknown>;
  readonly onClose: () => void;
}
export function DirectBookingOfferDialog({
  serviceName,
  currency,
  initialProvider,
  initialAmount,
  onSubmit,
  onClose,
}: DirectBookingOfferDialogProps) {
  const [provider, setProvider] = useState(initialProvider ?? "");
  const [amount, setAmount] = useState(
    initialAmount == null ? "" : String(initialAmount),
  );
  const [file, setFile] = useState<File | null>(null);
  const validFile =
    file &&
    file.name.toLowerCase().endsWith(".pdf") &&
    file.size <= 20 * 1024 * 1024 &&
    file.size > 0;
  const validAmount =
    Number.isFinite(Number(amount)) &&
    Number(amount) > 0 &&
    /^\d+(\.\d{1,2})?$/.test(amount);
  return (
    <ActionJourneyDialog
      canConfirm={Boolean(provider.trim() && validAmount && validFile)}
      confirmLabel="Send for approval"
      description="Review the provider, proposed amount and offer document. Sending asks the Lead Planner to approve the commitment; it does not confirm an agreement."
      onClose={onClose}
      onConfirm={async () => {
        if (file)
          await onSubmit({
            providerName: provider.trim(),
            amount: Number(amount),
            offer: file,
          });
      }}
      successDescription="The Lead Planner has been notified. After approval, record the booking agreement before delivery starts."
      successTitle="Booking sent for approval"
      title="Prepare direct booking offer"
    >
      <RecordFacts
        columns={1}
        facts={[{ label: "Service", value: serviceName }]}
      />
      <EntryField
        label="Provider name"
        maxLength={255}
        onChange={setProvider}
        required
        value={provider}
      />
      <EntryField
        description="Enter the full proposed booking amount, with up to two decimal places."
        kind="number"
        label={`Proposed amount (${currency})`}
        min={0}
        onChange={setAmount}
        required
        step="0.01"
        value={amount}
      />
      <EntryField
        accept="application/pdf,.pdf"
        description="PDF, up to 20 MB. The Lead Planner reviews this offer before approving."
        error={
          file && !validFile
            ? "Choose a nonempty PDF no larger than 20 MB."
            : undefined
        }
        kind="file"
        label="Supplier offer document"
        onFileChange={setFile}
        required
      />
    </ActionJourneyDialog>
  );
}
