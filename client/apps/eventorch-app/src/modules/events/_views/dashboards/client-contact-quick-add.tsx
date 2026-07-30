"use client";

import { MainButton } from "@eventorch/ui/lib/button/index";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useAddClientContactMutation,
  type EventClientContact,
} from "../../services/event-client-contact.service";
import {
  ClientContactDialog,
  EMPTY_CONTACT_FORM,
} from "./client-contact-dialog";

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
  const [error, setError] = useState<string | null>(null);

  /** Opens a fresh contact form and removes an error from an earlier attempt. */
  function openDialog() {
    setError(null);
    setOpen(true);
  }

  /** Persists the contact, then returns the planner to the workflow they were completing. */
  function addClientContact(values: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
  }) {
    setError(null);
    addContact.mutate(values, {
      onSuccess: (contact) => {
        setOpen(false);
        onAdded?.(contact);
      },
      onError: (requestError) =>
        setError(
          getApiErrorMessage(
            requestError,
            "The client contact could not be added. Check the details and try again.",
          ),
        ),
    });
  }

  return (
    <>
      <MainButton
        onClick={openDialog}
        size="default"
        type="button"
        variant="primary"
      >
        {triggerLabel}
      </MainButton>
      <ClientContactDialog
        error={error}
        initial={EMPTY_CONTACT_FORM}
        onOpenChange={setOpen}
        onSave={addClientContact}
        open={open}
        saving={addContact.isPending}
      />
    </>
  );
}
