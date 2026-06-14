"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useEventClientContacts,
  useAddClientContactMutation,
  useClientPortalAccess,
} from "../../services/event-client-contact.service";
import { ClientContactRow } from "./client-contact-row";
import {
  ClientContactDialog,
  EMPTY_CONTACT_FORM,
} from "./client-contact-dialog";

export function ClientContactsTab({ eventId }: { readonly eventId: string }) {
  const { data: contacts = [], isLoading } = useEventClientContacts(eventId);
  const { data: accessRecords = [] } = useClientPortalAccess(eventId);
  const [addOpen, setAddOpen] = useState(false);
  const add = useAddClientContactMutation(eventId);
  const portalAccessByContactId = new Map(
    accessRecords
      .filter((record) => record.clientContactId != null)
      .map((record) => [record.clientContactId, record] as const),
  );

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end">
        <p className="flex-1 text-sm leading-relaxed text-ink-4">
          Client-side contacts for this event. These are stakeholders who need
          visibility into planning progress.
        </p>
        <Button
          type="button"
          variant="primaryOutline"
          className="w-full sm:w-auto"
          onClick={() => setAddOpen(true)}
        >
          <Icon name="Plus" size={14} className="mr-1.5" />
          Add contact
        </Button>
      </div>

      {isLoading ? (
        <div className="text-ink-4 text-sm py-8 text-center">
          Loading contacts…
        </div>
      ) : contacts.length === 0 ? (
        <div className="bg-eo-card border border-rule rounded-lg p-8 text-center">
          <div className="text-ink-4 text-sm">
            No client contacts added yet.
          </div>
          <div className="text-ink-5 text-xs mt-1">
            Add client-side stakeholders who should have visibility into this
            event.
          </div>
        </div>
      ) : (
        <div className="bg-eo-card border border-rule rounded-lg overflow-hidden divide-y divide-rule">
          {contacts.map((contact) => (
            <ClientContactRow
              key={contact.id}
              contact={contact}
              eventId={eventId}
              portalAccess={portalAccessByContactId.get(contact.id) ?? null}
            />
          ))}
        </div>
      )}

      <ClientContactDialog
        open={addOpen}
        onOpenChange={(open) => {
          if (!open) setAddOpen(false);
        }}
        initial={EMPTY_CONTACT_FORM}
        saving={add.isPending}
        onSave={(values) => {
          add.mutate(
            {
              name: values.name,
              email: values.email,
              role: values.role || undefined,
            },
            { onSuccess: () => setAddOpen(false) },
          );
        }}
      />
    </div>
  );
}
