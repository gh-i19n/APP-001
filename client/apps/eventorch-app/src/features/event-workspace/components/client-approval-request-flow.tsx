"use client";

import {
  useAddClientContactMutation,
  type EventClientContact,
} from "@/features/event-workspace/services/event-client-contact.service";
import {
  ClientContactDialog,
  EMPTY_CONTACT_FORM,
} from "@/features/organization/components/client-contact-dialog";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  ApprovalResponse,
  ApprovalStatus,
} from "@eventorch/api/contracts/approval";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import { ContentPanel } from "@eventorch/ui/components/content-panel";
import { CheckboxControl } from "@eventorch/ui/components/form-controls";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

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
  readonly onSend: (
    values: {
      readonly contactIds: readonly string[];
      readonly description: string | null;
      readonly dueDate: string | null;
    },
    requestKey: string,
  ) => Promise<ApprovalResponse>;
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
  const [resultStatus, setResultStatus] = useState<ApprovalStatus | null>(null);
  const [sending, setSending] = useState(false);
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const addContact = useAddClientContactMutation(eventId);
  const selectedContacts = contacts.filter((contact) =>
    selectedIds.includes(contact.id),
  );

  /** Clears the completed or cancelled journey before its next opening. */
  function close() {
    if (requestKey !== null && step === "confirm") return;
    setStep("closed");
    setSelectedIds([]);
    setDescription("");
    setDueDate("");
    setRequestKey(null);
    setResultStatus(null);
    setSentNames([]);
  }

  /** Adds or removes one client decision-maker from this request. */
  function toggleRecipient(contactId: string) {
    if (requestKey !== null) return;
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
        if (requestKey !== null) return;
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
    const stableRequestKey = requestKey ?? globalThis.crypto.randomUUID();
    setRequestKey(stableRequestKey);
    try {
      const result = await onSend(
        {
          contactIds: selectedIds,
          description: description.trim() || null,
          dueDate: dueDate || null,
        },
        stableRequestKey,
      );
      setResultStatus(result.status);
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
      <ActionButton
        id="client-approval-request-trigger"
        isDisabled={disabled}
        onClick={() => setStep("recipients")}
        type="button"
        size="sm"
      >
        Choose client approvers
      </ActionButton>

      <AppDialog
        className={cn("sm:max-w-lg")}
        description="Choose every client stakeholder whose decision is required. The request completes only when all selected recipients approve."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton onClick={close} type="button" variant="outline">
              Cancel
            </ActionButton>
            {contacts.length > 0 ? (
              <ActionButton
                isDisabled={selectedIds.length === 0}
                onClick={() => setStep("details")}
                type="button"
              >
                Continue
              </ActionButton>
            ) : (
              <ActionButton onClick={() => setStep("addContact")} type="button">
                Add a client contact
              </ActionButton>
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
                <ContentPanel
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
                    <CheckboxControl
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
                </ContentPanel>
              );
            })}
            <ActionButton
              className={cn("px-0")}
              onClick={() => setStep("addContact")}
              size="sm"
              type="button"
              variant="link"
            >
              Add another client contact
            </ActionButton>
          </div>
        ) : (
          <EmptyState
            className="border-0 py-4 md:p-6"
            icon={<Icon name="People" size={20} />}
            title="No client contacts yet"
            description="Add the stakeholder responsible for accepting this Concept. You will return here with them already selected."
          />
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
            <ActionButton
              onClick={() => setStep("recipients")}
              type="button"
              variant="outline"
            >
              Back
            </ActionButton>
            <ActionButton onClick={() => setStep("confirm")} type="button">
              Review request
            </ActionButton>
          </div>
        }
        onOpenChange={(open) => !open && setStep("recipients")}
        open={step === "details"}
        title="Set the approval request"
      >
        <div className={cn("space-y-4")}>
          <FormControl>
            <FormControlLabel
              className={cn("text-xs font-medium text-foreground-muted")}
              htmlFor="concept-approval-context"
            >
              Context for the client
            </FormControlLabel>
            <TextAreaInput
              className={cn("min-h-24 resize-none")}
              id="concept-approval-context"
              onChange={(event) => {
                if (requestKey !== null) return;
                setDescription(event.target.value);
              }}
              placeholder="Explain what changed, what needs attention, or what the client is approving."
              value={description}
            />
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="concept-approval-due-date">
              Decision due date
            </FormControlLabel>
            <DatePicker
              id="concept-approval-due-date"
              onChange={(value) => {
                if (requestKey !== null) return;
                setDueDate(value);
              }}
              placeholder="Select due date"
              value={dueDate}
            />
          </FormControl>
        </div>
      </AppDialog>

      <AppDialog
        className={cn("sm:max-w-lg")}
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              isDisabled={sending || isSending || requestKey !== null}
              onClick={() => setStep("details")}
              type="button"
              variant="outline"
            >
              Back
            </ActionButton>
            <ActionButton
              isDisabled={sending || isSending}
              isLoading={sending || isSending}
              onClick={send}
              type="button"
            >
              Send approval request
            </ActionButton>
          </div>
        }
        onOpenChange={(open) =>
          !open && !sending && requestKey === null && setStep("details")
        }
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
            <ActionButton onClick={close} type="button">
              Done
            </ActionButton>
          </div>
        }
        onOpenChange={(open) => !open && close()}
        open={step === "sent"}
        title={
          resultStatus === "SENT"
            ? "Concept sent for approval"
            : "Approval request already processed"
        }
      >
        <EmptyState
          className="border-0 py-4 md:p-6"
          icon={
            <Icon className={cn("text-success")} name="TickCircle" size={20} />
          }
          title={
            resultStatus === "SENT"
              ? "Waiting for the client"
              : `Current request status: ${resultStatus ?? "Unknown"}`
          }
          description={
            resultStatus === "SENT"
              ? `${sentNames.join(", ")} received the approval request. Their individual decisions will appear on this page.`
              : "This retry found an existing request that has already been processed. Close this dialog to view its current workflow status."
          }
        />
      </AppDialog>
    </>
  );
}
