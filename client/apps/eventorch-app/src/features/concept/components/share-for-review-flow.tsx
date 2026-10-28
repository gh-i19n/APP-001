"use client";

import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import {
  useAddClientContactMutation,
  useEventClientContacts,
  type EventClientContact,
} from "@/features/event-workspace/services/event-client-contact.service";
import {
  ClientContactFields,
  EMPTY_CONTACT_FORM,
  type ContactFormValues,
} from "@/features/organization/components/client-contact-dialog";
import { feedback } from "@/infrastructure/services/feedback";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type { ClientContact } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { SuccessModal } from "@eventorch/ui/components/success-modal";
import { cn } from "@eventorch/ui/lib/utils";
import { CheckboxControl } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

type Step = "closed" | "recipients" | "contact" | "confirm" | "sent";

interface ReviewSendResult {
  readonly failedRecipients?: readonly string[];
  readonly batchId?: string;
}

interface ShareForReviewFlowProperties {
  readonly eventId?: string;
  readonly clientContacts: readonly ClientContact[];
  readonly onSend: (
    emails: readonly string[],
  ) => Promise<ReviewSendResult | unknown>;
  readonly onRetryFailed?: (
    batchId: string,
    emails: readonly string[],
  ) => Promise<ReviewSendResult | unknown>;
  readonly isSending: boolean;
  readonly triggerLabel: string;
  readonly subjectDescription: string;
  readonly subjectNoun?: string;
  readonly decisionVerb?: string;
  readonly disabled?: boolean;
  readonly triggerClassName?: string;
  readonly onViewReviewStatus?: () => void;
}

/** Keeps the client-review task in one dialog from recipient selection to completion. */
export function ShareForReviewFlow({
  eventId,
  clientContacts,
  onSend,
  onRetryFailed,
  isSending,
  triggerLabel,
  subjectDescription,
  subjectNoun = "brief",
  decisionVerb = "confirm",
  disabled = false,
  triggerClassName,
  onViewReviewStatus,
}: ShareForReviewFlowProperties) {
  const [step, setStep] = useState<Step>("closed");
  const [selectedEmails, setSelectedEmails] = useState<readonly string[]>([]);
  const [addedContacts, setAddedContacts] = useState<readonly ClientContact[]>(
    [],
  );
  const [sentTo, setSentTo] = useState<readonly string[]>([]);
  const [failedTo, setFailedTo] = useState<readonly string[]>([]);
  const [sentBatchId, setSentBatchId] = useState<string | null>(null);
  const [retryBatchId, setRetryBatchId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [contactValues, setContactValues] =
    useState<ContactFormValues>(EMPTY_CONTACT_FORM);
  const [contactError, setContactError] = useState<string | null>(null);
  const addContact = useAddClientContactMutation(eventId ?? "");
  const contactsQuery = useEventClientContacts(eventId ?? "");
  const authorization = useEventAuthorization(eventId);
  const canManageContacts = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "MANAGE_TEAM",
  );

  const baseContacts =
    eventId && contactsQuery.isSuccess
      ? (contactsQuery.data ?? [])
      : clientContacts;
  const contacts = [...baseContacts, ...addedContacts].filter(
    (contact, index, all) =>
      all.findIndex(
        (candidate) =>
          candidate.email.trim().toLowerCase() ===
          contact.email.trim().toLowerCase(),
      ) === index,
  );
  const selectedContacts = contacts.filter((contact) =>
    selectedEmails.includes(contact.email),
  );
  const hasContacts = contacts.length > 0;
  const contactsLoading = Boolean(eventId && contactsQuery.isLoading);

  function close() {
    setStep("closed");
    setSelectedEmails([]);
    setAddedContacts([]);
    setContactValues(EMPTY_CONTACT_FORM);
    setContactError(null);
    setSentTo([]);
    setFailedTo([]);
    setSentBatchId(null);
    setRetryBatchId(null);
  }

  function toggle(email: string) {
    setSelectedEmails((previous) =>
      previous.includes(email)
        ? previous.filter((candidate) => candidate !== email)
        : [...previous, email],
    );
  }

  function openContactStep() {
    setContactValues(EMPTY_CONTACT_FORM);
    setContactError(null);
    setStep("contact");
  }

  function saveContact() {
    const name = contactValues.name.trim();
    const email = contactValues.email.trim().toLowerCase();
    if (!name) {
      setContactError("Enter the client contact’s name.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setContactError("Enter a valid email address.");
      return;
    }
    if (
      contacts.some((contact) => contact.email.trim().toLowerCase() === email)
    ) {
      setContactError("This email is already saved for the event.");
      return;
    }

    addContact.mutate(
      { name, email, role: contactValues.role },
      {
        onSuccess: (contact: EventClientContact) => {
          setAddedContacts((previous) => [...previous, contact]);
          setSelectedEmails((previous) =>
            previous.includes(contact.email)
              ? previous
              : [...previous, contact.email],
          );
          setStep("recipients");
          feedback.success(`${contact.name} added and selected for review`);
        },
        onError: (error) =>
          feedback.error(
            error,
            "The client contact could not be added. Check the details and try again.",
          ),
      },
    );
  }

  async function send() {
    setSending(true);
    try {
      const emails = selectedContacts.map((contact) => contact.email);
      const rawResult =
        retryBatchId && onRetryFailed
          ? await onRetryFailed(retryBatchId, emails)
          : await onSend(emails);
      const result: ReviewSendResult =
        rawResult && typeof rawResult === "object"
          ? (rawResult as ReviewSendResult)
          : {};
      const failedEmails = result.failedRecipients ?? [];
      const failedSet = new Set(
        failedEmails.map((email) => email.trim().toLowerCase()),
      );
      const failedRecipientEmails = selectedContacts
        .filter((contact) => failedSet.has(contact.email.trim().toLowerCase()))
        .map((contact) => contact.email);
      setFailedTo(failedRecipientEmails);
      setSentBatchId(result.batchId ?? sentBatchId);
      const newlySent = selectedContacts
        .filter((contact) => !failedSet.has(contact.email.trim().toLowerCase()))
        .map((contact) => contact.name);
      setSentTo((previous) =>
        retryBatchId ? [...new Set([...previous, ...newlySent])] : newlySent,
      );
      setRetryBatchId(null);
      setStep("sent");
    } catch (error) {
      feedback.error(
        error,
        `Unable to send the ${subjectNoun} for client review.`,
      );
    } finally {
      setSending(false);
    }
  }

  const title =
    step === "contact"
      ? "Add a client contact"
      : step === "confirm"
        ? "Confirm client review"
        : step === "sent"
          ? sentTo.length > 0
            ? `${subjectNoun} review request sent`
            : `${subjectNoun} review delivery needs attention`
          : `Share ${subjectNoun} for client review`;

  const description =
    step === "recipients"
      ? subjectDescription
      : step === "contact"
        ? `Save the person who should review the ${subjectNoun}. They will be selected automatically.`
        : step === "confirm"
          ? "Check the recipients before sending the secure review link."
          : step === "sent"
            ? sentTo.length > 0
              ? `The ${subjectNoun} was sent to ${sentTo.join(", ")}.`
              : `The ${subjectNoun} could not be delivered yet.`
            : undefined;

  const successModalOpen = step === "sent" && sentTo.length > 0;
  const subjectTitle = `${subjectNoun.charAt(0).toUpperCase()}${subjectNoun.slice(1)}`;

  return (
    <>
      <ActionButton
        className={cn(triggerClassName)}
        isDisabled={disabled}
        onClick={() => setStep("recipients")}
        size="default"
        type="button"
        variant="primary"
      >
        <Icon className="mr-2" name="Export" size={14} />
        {triggerLabel}
      </ActionButton>

      <AppDialog
        className="sm:max-w-lg"
        description={description ?? title}
        footer={
          <div className="flex justify-end gap-2">
            {step === "recipients" ? (
              <>
                <ActionButton onClick={close} type="button" variant="outline">
                  Cancel
                </ActionButton>
                {contactsLoading ? (
                  <ActionButton isDisabled type="button" variant="primary">
                    Loading contacts…
                  </ActionButton>
                ) : hasContacts ? (
                  <ActionButton
                    isDisabled={selectedContacts.length === 0}
                    onClick={() => setStep("confirm")}
                    type="button"
                    variant="primary"
                  >
                    Continue
                  </ActionButton>
                ) : canManageContacts ? (
                  <ActionButton
                    isDisabled={!eventId}
                    onClick={openContactStep}
                    type="button"
                    variant="primary"
                  >
                    Add client contact
                  </ActionButton>
                ) : (
                  <ActionButton onClick={close} type="button" variant="outline">
                    Done
                  </ActionButton>
                )}
              </>
            ) : step === "contact" ? (
              <>
                <ActionButton
                  onClick={() => setStep("recipients")}
                  type="button"
                  variant="outline"
                >
                  Back
                </ActionButton>
                <ActionButton
                  isDisabled={addContact.isPending}
                  onClick={saveContact}
                  type="button"
                  variant="primary"
                >
                  {addContact.isPending ? "Saving…" : "Save contact"}
                </ActionButton>
              </>
            ) : step === "confirm" ? (
              <>
                <ActionButton
                  onClick={() => setStep("recipients")}
                  type="button"
                  variant="outline"
                >
                  Back
                </ActionButton>
                <ActionButton
                  isDisabled={sending || isSending}
                  onClick={send}
                  type="button"
                  variant="primary"
                >
                  {sending || isSending ? "Sending…" : "Send brief"}
                </ActionButton>
              </>
            ) : step === "sent" ? (
              <>
                {failedTo.length > 0 ? (
                  <ActionButton
                    isDisabled={Boolean(onRetryFailed && !sentBatchId)}
                    onClick={() => {
                      setSelectedEmails(failedTo);
                      setRetryBatchId(onRetryFailed ? sentBatchId : null);
                      setStep("confirm");
                    }}
                    type="button"
                    variant="outline"
                  >
                    Retry failed
                  </ActionButton>
                ) : null}
                {onViewReviewStatus ? (
                  <ActionButton
                    onClick={() => {
                      close();
                      onViewReviewStatus?.();
                    }}
                    type="button"
                    variant="outline"
                  >
                    View review status
                  </ActionButton>
                ) : null}
                <ActionButton onClick={close} type="button" variant="primary">
                  Done
                </ActionButton>
              </>
            ) : null}
          </div>
        }
        onOpenChange={(open) => !open && !sending && close()}
        open={step !== "closed" && !successModalOpen}
        title={title}
      >
        {step === "recipients" ? (
          <div className="space-y-4">
            <div>
              <p className="m-0 text-sm font-medium text-foreground">
                Who should review the {subjectNoun}?
              </p>
              <p className="m-0 mt-1 text-sm text-foreground-muted">
                They will receive a secure link to {decisionVerb} the{" "}
                {subjectNoun} or request changes.
              </p>
            </div>
            {contactsLoading ? (
              <div className="rounded-lg bg-surface-subtle p-4 text-sm text-foreground-muted">
                Loading client contacts…
              </div>
            ) : hasContacts ? (
              <div className="space-y-2">
                {contacts.map((contact) => {
                  const checked = selectedEmails.includes(contact.email);
                  return (
                    <label
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 transition-colors",
                        checked
                          ? "border-primary bg-primary-subtle"
                          : "border-border hover:bg-surface-subtle",
                      )}
                      key={contact.email}
                    >
                      <CheckboxControl
                        checked={checked}
                        onCheckedChange={() => toggle(contact.email)}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-foreground">
                          {contact.name}
                        </span>
                        <span className="block truncate text-xs text-foreground-muted">
                          {contact.email}
                          {contact.role ? ` · ${contact.role}` : ""}
                        </span>
                      </span>
                    </label>
                  );
                })}
                {canManageContacts ? (
                  <ActionButton
                    className="px-0"
                    isDisabled={!eventId}
                    onClick={openContactStep}
                    size="sm"
                    type="button"
                    variant="link"
                  >
                    Add another client contact
                  </ActionButton>
                ) : null}
              </div>
            ) : (
              <div className="rounded-lg bg-surface-subtle p-4">
                <Icon
                  className="mb-3 text-foreground-muted"
                  name="People"
                  size={22}
                />
                <p className="m-0 text-sm font-medium text-foreground">
                  Add a client contact before sharing
                </p>
                <p className="m-0 mt-1 text-sm text-foreground-muted">
                  The {subjectNoun} can be sent only to people saved for this
                  event. Add the client stakeholder who should review it.
                </p>
                {!canManageContacts ? (
                  <div className="mt-3 space-y-2">
                    <p className="m-0 text-sm text-foreground-muted">
                      Ask an event manager to add the reviewer, then return
                      here.
                    </p>
                    {eventId ? (
                      <ActionButton
                        className="px-0"
                        href={`/events/${eventId}/people?tab=clients`}
                        size="sm"
                        type="button"
                        variant="link"
                      >
                        Open client contacts
                      </ActionButton>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : step === "contact" ? (
          <ClientContactFields
            values={contactValues}
            localError={contactError}
            onChange={(patch) => {
              setContactValues((previous) => ({ ...previous, ...patch }));
              setContactError(null);
            }}
          />
        ) : step === "confirm" ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-surface-subtle p-4">
              <p className="m-0 text-xs font-medium text-foreground-muted">
                {subjectNoun}
              </p>
              <p className="m-0 mt-1 text-sm font-medium text-foreground">
                {selectedContacts.length}{" "}
                {selectedContacts.length === 1 ? "recipient" : "recipients"}
              </p>
            </div>
            <div>
              <p className="m-0 text-sm font-medium text-foreground">
                This secure link will be sent to:
              </p>
              <ul className="m-0 mt-2 space-y-1 pl-5 text-sm text-foreground-muted">
                {selectedContacts.map((contact) => (
                  <li key={contact.email}>
                    {contact.name} · {contact.email}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : step === "sent" ? (
          <div className="rounded-lg bg-warning-subtle p-4">
            <div className="flex items-start gap-3">
              <Icon className="mt-0.5 text-warning" name="Danger" size={20} />
              <div>
                <p className="m-0 text-sm font-medium text-foreground">
                  The {subjectNoun} could not be delivered yet.
                </p>
                <p className="m-0 mt-1 text-sm text-foreground-muted">
                  Check the delivery issue and retry the invitation.
                </p>
                {failedTo.length > 0 ? (
                  <p className="m-0 mt-2 text-sm text-danger">
                    We could not send the link to {failedTo.join(", ")}.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </AppDialog>
      <SuccessModal
        className="sm:max-w-lg"
        description={`The ${subjectNoun} was sent to ${sentTo.join(", ")}.`}
        actions={
          <>
            {failedTo.length > 0 ? (
              <ActionButton
                className="min-h-11 sm:min-h-9"
                isDisabled={Boolean(onRetryFailed && !sentBatchId)}
                onClick={() => {
                  setSelectedEmails(failedTo);
                  setRetryBatchId(onRetryFailed ? sentBatchId : null);
                  setStep("confirm");
                }}
                size="default"
                type="button"
                variant="outline"
              >
                Retry failed
              </ActionButton>
            ) : null}
            {onViewReviewStatus ? (
              <ActionButton
                className="min-h-11 sm:min-h-9"
                onClick={() => {
                  close();
                  onViewReviewStatus();
                }}
                size="default"
                type="button"
                variant="outline"
              >
                View review status
              </ActionButton>
            ) : null}
            <ActionButton
              className="min-h-11 sm:min-h-9"
              onClick={close}
              size="default"
              type="button"
              variant="primary"
            >
              Done
            </ActionButton>
          </>
        }
        onOpenChange={(open) => !open && !sending && close()}
        open={successModalOpen}
        title={`${subjectTitle} review request sent`}
      >
        <div className="max-w-sm space-y-2">
          <p className="m-0 text-sm text-foreground-muted">
            Their response will appear here when they {decisionVerb} it or
            request changes. The secure link also gives them access to the
            client portal for this event.
          </p>
          {failedTo.length > 0 ? (
            <p className="m-0 text-sm text-warning">
              We could not send the link to {failedTo.join(", ")}.
            </p>
          ) : null}
        </div>
      </SuccessModal>
    </>
  );
}
