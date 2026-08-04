"use client";

import { feedback } from "../../../../lib/tools/feedback";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useState } from "react";
import type { ClientContact } from "../../types/corporate-planning";
import {
  ClientContactDialog,
  EMPTY_CONTACT_FORM,
} from "../dashboards/client-contact-dialog";

/** One explicit state keeps the external-request journey on a valid step. */
type Step = "recipients" | "addContact" | "confirm" | "sent";

interface PlanningIssueEscalationFlowProps {
  readonly addingContact: boolean;
  readonly clientContacts: readonly ClientContact[];
  readonly question: string;
  readonly onAddContact?: (values: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
  }) => Promise<ClientContact>;
  readonly onCancel: () => void;
  readonly onSend: (contact: ClientContact) => Promise<unknown>;
  readonly onSent: () => void;
}

/**
 * Guides one clarification question from recipient selection through explicit
 * confirmation and an acknowledged terminal state. Missing contacts are an
 * offered detour that returns to the same journey with the new contact chosen.
 */
export function PlanningIssueEscalationFlow({
  addingContact,
  clientContacts,
  question,
  onAddContact,
  onCancel,
  onSend,
  onSent,
}: PlanningIssueEscalationFlowProps) {
  const [step, setStep] = useState<Step>("recipients");
  const [selectedEmail, setSelectedEmail] = useState("");
  const [addedContacts, setAddedContacts] = useState<readonly ClientContact[]>(
    [],
  );
  const [sending, setSending] = useState(false);
  const contacts = [...clientContacts, ...addedContacts].filter(
    (contact, index, all) =>
      all.findIndex((candidate) => candidate.email === contact.email) === index,
  );
  const selectedContact = contacts.find(
    (contact) => contact.email === selectedEmail,
  );

  /** Returns to the row only when no external request is in flight. */
  function close() {
    if (!sending) onCancel();
  }

  /** Saves the missing prerequisite and returns with it already selected. */
  async function saveContact(values: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
  }) {
    if (!onAddContact) return;
    try {
      const contact = await onAddContact(values);
      setAddedContacts((current) => [...current, contact]);
      setSelectedEmail(contact.email);
      setStep("recipients");
      feedback.success(`${contact.name} added as a client contact`);
    } catch (error) {
      feedback.error(
        error,
        "The client contact could not be added. Check the details and try again.",
      );
    }
  }

  /** Dispatches the request and preserves confirmation state if sending fails. */
  async function send() {
    if (!selectedContact) return;
    setSending(true);
    try {
      await onSend(selectedContact);
      setStep("sent");
    } catch (error) {
      feedback.error(
        error,
        "The question could not be sent. Check the connection and try again.",
      );
    } finally {
      setSending(false);
    }
  }

  /** Closes the acknowledged success state and updates the parent row. */
  function finish() {
    onSent();
  }

  return (
    <>
      <AppDialog
        className={cn("sm:max-w-lg")}
        description="Choose the client stakeholder who can answer this question. Nothing is sent until the next confirmation step."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton onClick={close} type="button" variant="outline">
              Cancel
            </MainButton>
            {contacts.length > 0 ? (
              <MainButton
                isDisabled={!selectedContact}
                onClick={() => setStep("confirm")}
                type="button"
                variant="primary"
              >
                Continue
              </MainButton>
            ) : (
              <MainButton
                isDisabled={!onAddContact}
                onClick={() => setStep("addContact")}
                type="button"
                variant="primary"
              >
                Add a client contact
              </MainButton>
            )}
          </div>
        }
        onOpenChange={(open) => !open && close()}
        open={step === "recipients"}
        title="Ask the client to resolve this question"
      >
        {contacts.length > 0 ? (
          <div className={cn("space-y-4")}>
            <div>
              <p
                className={cn(
                  "m-0 text-xs font-semibold uppercase tracking-wide text-foreground-muted",
                )}
              >
                Question
              </p>
              <p
                className={cn(
                  "m-0 mt-1 text-sm leading-relaxed text-foreground",
                )}
              >
                {question}
              </p>
            </div>
            <div>
              <p
                className={cn(
                  "m-0 mb-2 text-xs font-medium text-foreground-muted",
                )}
              >
                Client stakeholder
              </p>
              <Select value={selectedEmail} onValueChange={setSelectedEmail}>
                <SelectTrigger className={cn("w-full bg-surface")}>
                  <SelectValue placeholder="Select a client contact" />
                </SelectTrigger>
                <SelectContent>
                  {contacts.map((contact) => (
                    <SelectItem key={contact.email} value={contact.email}>
                      {contact.name} · {contact.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <MainButton
              className={cn("h-auto px-0")}
              isDisabled={!onAddContact}
              onClick={() => setStep("addContact")}
              size="sm"
              type="button"
              variant="link"
            >
              Add another client contact
            </MainButton>
          </div>
        ) : (
          <Empty className={cn("border-0 p-2 md:p-4")}>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="Users" size={20} />
              </EmptyMedia>
              <EmptyTitle>No client contact is available yet</EmptyTitle>
              <EmptyDescription>
                Add the stakeholder responsible for this decision. You will
                return here with that person already selected.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent />
          </Empty>
        )}
      </AppDialog>

      <ClientContactDialog
        initial={EMPTY_CONTACT_FORM}
        onOpenChange={(open) => !open && setStep("recipients")}
        onSave={saveContact}
        open={step === "addContact"}
        saving={addingContact}
      />

      <ConfirmDialog
        confirmLabel={`Send to ${selectedContact?.name ?? "client"}`}
        description={`${selectedContact?.name ?? "The selected client"} will receive this question and be asked to provide the deciding answer.`}
        isPending={sending}
        onConfirm={send}
        onOpenChange={(open) => !open && !sending && setStep("recipients")}
        open={step === "confirm"}
        pendingLabel="Sending…"
        title="Send this question to the client?"
      />

      <AppDialog
        className={cn("sm:max-w-md")}
        footer={
          <div className={cn("flex justify-end")}>
            <MainButton onClick={finish} type="button" variant="primary">
              Done
            </MainButton>
          </div>
        }
        onOpenChange={(open) => !open && finish()}
        open={step === "sent"}
        title="Question sent to the client"
      >
        <div className={cn("py-2 text-center")}>
          <Icon
            className={cn("mx-auto mb-3 text-success")}
            name="CheckCircle"
            size={32}
          />
          <p className={cn("m-0 text-sm text-foreground")}>
            {selectedContact?.name} now owns the next answer.
          </p>
          <p className={cn("m-0 mt-1 text-sm text-foreground-muted")}>
            Their response will return to this queue for review before it
            changes the planning baseline.
          </p>
        </div>
      </AppDialog>
    </>
  );
}
