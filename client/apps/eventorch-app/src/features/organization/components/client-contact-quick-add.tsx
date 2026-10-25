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
import { ActionButton } from "@eventorch/ui/components/action-button";
import { useState } from "react";

interface ClientContactQuickAddProps {
  readonly eventId: string;
  readonly onAdded?: (contact: EventClientContact) => void;
  readonly triggerLabel?: string;
}

/**
 * Adds a client recipient without taking the planner out of their active
 * Concept workflow. The event-contact query invalidates on success, while the
 * caller can immediately select the new recipient for its pending action.
 */
export function ClientContactQuickAdd({
  eventId,
  onAdded,
  triggerLabel = "Add client contact",
}: ClientContactQuickAddProps) {
  const addContact = useAddClientContactMutation(eventId);
  const [open, setOpen] = useState(false);

  /**
   * Persists the contact, then returns the planner to the workflow they were
   * completing. Both outcomes are reported through the toast channel: the
   * dialog closes on success so an inline banner would have nowhere to live,
   * and on failure the form stays open with the toast explaining why.
   */
  function addClientContact(values: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
  }) {
    addContact.mutate(values, {
      onSuccess: (contact) => {
        setOpen(false);
        feedback.success(`${contact.name} added as a client contact`);
        onAdded?.(contact);
      },
      onError: (requestError) =>
        feedback.error(
          requestError,
          "The client contact could not be added. Check the details and try again.",
        ),
    });
  }

  return (
    <>
      <ActionButton
        onClick={() => setOpen(true)}
        size="default"
        type="button"
        variant="primary"
      >
        {triggerLabel}
      </ActionButton>
      <ClientContactDialog
        initial={EMPTY_CONTACT_FORM}
        onOpenChange={setOpen}
        onSave={addClientContact}
        open={open}
        saving={addContact.isPending}
      />
    </>
  );
}
