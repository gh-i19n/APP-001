"use client";

import { useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Card } from "@eventorch/ui/components/card";
import { Checkbox } from "@eventorch/ui/components/checkbox";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { feedback } from "@/lib/tools/feedback";
import {
  useAddClientContactMutation,
  type EventClientContact,
} from "../../services/event-client-contact.service";
import {
  ClientContactDialog,
  EMPTY_CONTACT_FORM,
} from "../dashboards/client-contact-dialog";

type Step =
  | "closed"
  | "recipients"
  | "addContact"
  | "details"
  | "confirm"
  | "sent";

interface ClientApprovalRequestFlowProps {
  readonly eventId: string;
  readonly contacts: readonly EventClientContact[];
  readonly disabled?: boolean;
  readonly isSending: boolean;
  readonly onSend: (values: {
    readonly contactIds: readonly string[];
    readonly description: string | null;
    readonly dueDate: string | null;
  }) => Promise<unknown>;
}

/**
 * Guides the planner through the complete client-approval dispatch journey.
 * The explicit step union prevents invalid combinations, offers contact
 * creation as a returning detour, and ends with an acknowledged terminal
 * state because this action creates an obligation outside the planning team.
 */
export function ClientApprovalRequestFlow({
  eventId,
  contacts,
  disabled = false,
  isSending,
  onSend,
}: ClientApprovalRequestFlowProps) {
  const [step, setStep] = useState<Step>("closed");
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [sentNames, setSentNames] = useState<readonly string[]>([]);
  const [sending, setSending] = useState(false);
  const addContact = useAddClientContactMutation(eventId);
  const selectedContacts = contacts.filter((contact) =>
    selectedIds.includes(contact.id),
  );

  /** Clears the completed or cancelled journey before its next opening. */
  function close() {
    setStep("closed");
    setSelectedIds([]);
    setDescription("");
    setDueDate("");
  }

  /** Adds or removes one client decision-maker from this request. */
  function toggleRecipient(contactId: string) {
    setSelectedIds((current) =>
      current.includes(contactId)
        ? current.filter((id) => id !== contactId)
        : [...current, contactId],
    );
  }

  /** Saves the missing contact and returns with that person already selected. */
  function saveContact(values: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
  }) {
    addContact.mutate(values, {
      onSuccess: (contact) => {
        setSelectedIds((current) => [...current, contact.id]);
        setStep("recipients");
        feedback.success(`${contact.name} added as a client contact`);
      },
      onError: (error) =>
        feedback.error(
          error,
          "The client contact could not be added. Check the details and try again.",
        ),
    });
  }

  /** Sends the frozen Concept package and preserves this step on failure. */
  async function send() {
    setSending(true);
    try {
      await onSend({
        contactIds: selectedIds,
        description: description.trim() || null,
        dueDate: dueDate || null,
      });
      setSentNames(selectedContacts.map((contact) => contact.name));
      setStep("sent");
    } catch (error) {
      feedback.error(error, "Unable to send the Concept for client approval.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <MainButton
        isDisabled={disabled}
        onClick={() => setStep("recipients")}
        type="button"
      >
        Send to client for approval
      </MainButton>

      <AppDialog
        className={cn("sm:max-w-lg")}
        description="Choose every client stakeholder whose decision is required. The request completes only when all selected recipients approve."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton onClick={close} type="button" variant="outline">
              Cancel
            </MainButton>
            {contacts.length > 0 ? (
              <MainButton
                isDisabled={selectedIds.length === 0}
                onClick={() => setStep("details")}
                type="button"
              >
                Continue
              </MainButton>
            ) : (
              <MainButton onClick={() => setStep("addContact")} type="button">
                Add a client contact
              </MainButton>
            )}
          </div>
        }
        onOpenChange={(open) => !open && close()}
        open={step === "recipients"}
        title="Who needs to approve the Concept?"
      >
        {contacts.length > 0 ? (
          <div className={cn("space-y-2")}>
            {contacts.map((contact) => {
              const checked = selectedIds.includes(contact.id);
              return (
                <Card
                  className={cn(
                    "p-0 shadow-none",
                    checked && "border-primary bg-primary-subtle/30",
                  )}
                  key={contact.id}
                >
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-3 px-3 py-3",
                    )}
                    htmlFor={`approval-recipient-${contact.id}`}
                  >
                    <Checkbox
                      checked={checked}
                      id={`approval-recipient-${contact.id}`}
                      onCheckedChange={() => toggleRecipient(contact.id)}
                    />
                    <span className={cn("min-w-0")}>
                      <span
                        className={cn(
                          "block truncate text-sm font-medium text-foreground",
                        )}
                      >
                        {contact.name}
                      </span>
                      <span
                        className={cn(
                          "block truncate text-xs text-foreground-muted",
                        )}
                      >
                        {contact.email}
                        {contact.role ? ` · ${contact.role}` : ""}
                      </span>
                    </span>
                  </label>
                </Card>
              );
            })}
            <MainButton
              className={cn("px-0")}
              onClick={() => setStep("addContact")}
              size="sm"
              type="button"
              variant="link"
            >
              Add another client contact
            </MainButton>
          </div>
        ) : (
          <Empty className={cn("border-0 py-4 md:p-6")}>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="Users" size={20} />
              </EmptyMedia>
              <EmptyTitle>No client contacts yet</EmptyTitle>
              <EmptyDescription>
                Add the stakeholder responsible for accepting this Concept. You
                will return here with them already selected.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </AppDialog>

      <ClientContactDialog
        initial={EMPTY_CONTACT_FORM}
        onOpenChange={(open) => !open && setStep("recipients")}
        onSave={saveContact}
        open={step === "addContact"}
        saving={addContact.isPending}
      />

      <AppDialog
        className={cn("sm:max-w-lg")}
        description="Add the context and decision date the client needs. Both fields are optional."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              onClick={() => setStep("recipients")}
              type="button"
              variant="outline"
            >
              Back
            </MainButton>
            <MainButton onClick={() => setStep("confirm")} type="button">
              Review request
            </MainButton>
          </div>
        }
        onOpenChange={(open) => !open && setStep("recipients")}
        open={step === "details"}
        title="Set the approval request"
      >
        <div className={cn("space-y-4")}>
          <div className={cn("space-y-1.5")}>
            <label
              className={cn("text-xs font-medium text-foreground-muted")}
              htmlFor="concept-approval-context"
            >
              Context for the client
            </label>
            <Textarea
              className={cn("min-h-24 resize-none")}
              id="concept-approval-context"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Explain what changed, what needs attention, or what the client is approving."
              value={description}
            />
          </div>
          <div className={cn("space-y-1.5")}>
            <p className={cn("m-0 text-xs font-medium text-foreground-muted")}>
              Decision due date
            </p>
            <DatePicker
              onChange={setDueDate}
              placeholder="Select due date"
              value={dueDate}
            />
          </div>
        </div>
      </AppDialog>

      <AppDialog
        className={cn("sm:max-w-lg")}
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              isDisabled={sending || isSending}
              onClick={() => setStep("details")}
              type="button"
              variant="outline"
            >
              Back
            </MainButton>
            <MainButton
              isDisabled={sending || isSending}
              isLoading={sending || isSending}
              onClick={send}
              type="button"
            >
              Send approval request
            </MainButton>
          </div>
        }
        onOpenChange={(open) => !open && !sending && setStep("details")}
        open={step === "confirm"}
        title="Send the Concept for approval?"
      >
        <div className={cn("space-y-4")}>
          <p
            className={cn("m-0 text-sm leading-relaxed text-foreground-muted")}
          >
            A frozen Concept package and secure decision link will be sent to:
          </p>
          <div
            className={cn(
              "divide-y divide-border rounded-lg bg-surface-subtle px-4",
            )}
          >
            {selectedContacts.map((contact) => (
              <div
                className={cn("flex items-center justify-between gap-4 py-3")}
                key={contact.id}
              >
                <span className={cn("text-sm font-medium text-foreground")}>
                  {contact.name}
                </span>
                <span className={cn("truncate text-xs text-foreground-muted")}>
                  {contact.email}
                </span>
              </div>
            ))}
          </div>
          <p
            className={cn("m-0 text-xs leading-relaxed text-foreground-muted")}
          >
            Every recipient must approve. A request for changes or rejection
            from any recipient returns the Concept to the planning team.
          </p>
        </div>
      </AppDialog>

      <AppDialog
        className={cn("sm:max-w-md")}
        footer={
          <div className={cn("flex justify-end")}>
            <MainButton onClick={close} type="button">
              Done
            </MainButton>
          </div>
        }
        onOpenChange={(open) => !open && close()}
        open={step === "sent"}
        title="Concept sent for approval"
      >
        <Empty className={cn("border-0 py-4 md:p-6")}>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon
                className={cn("text-success")}
                name="CheckCircle2"
                size={20}
              />
            </EmptyMedia>
            <EmptyTitle>Waiting for the client</EmptyTitle>
            <EmptyDescription>
              {sentNames.join(", ")} received the approval request. Their
              individual decisions will appear on this page.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent />
        </Empty>
      </AppDialog>
    </>
  );
}
