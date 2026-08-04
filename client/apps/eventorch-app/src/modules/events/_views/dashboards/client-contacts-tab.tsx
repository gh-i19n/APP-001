"use client";

import { useState } from "react";
import { MainButton } from "@eventorch/ui/lib/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { feedback } from "@/lib/tools/feedback";
import { useOrganizationClientContacts } from "../../../organization/services/organization-client-contact.service";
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
import { useEventAuthorization } from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";

export function ClientContactsTab({ eventId }: { readonly eventId: string }) {
  const { data: contacts = [], isLoading } = useEventClientContacts(eventId);
  const { data: accessRecords = [] } = useClientPortalAccess(eventId);
  const { data: savedContacts = [] } = useOrganizationClientContacts();
  const [addOpen, setAddOpen] = useState(false);
  const authorization = useEventAuthorization(eventId);
  const canManageTeam = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "MANAGE_TEAM",
  );
  const add = useAddClientContactMutation(eventId);
  const portalAccessByContactId = new Map(
    accessRecords
      .filter((record) => record.clientContactId != null)
      .map((record) => [record.clientContactId, record] as const),
  );
  const availableSavedContacts = savedContacts.filter(
    (savedContact) =>
      !contacts.some(
        (contact) =>
          contact.email.toLowerCase() === savedContact.email.toLowerCase(),
      ),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-5 sm:px-6 lg:pb-14 lg:pt-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end">
        <p className="flex-1 text-sm leading-relaxed text-foreground-muted">
          Client-side contacts for this event. These are stakeholders who need
          visibility into planning progress.
        </p>
        {canManageTeam ? <MainButton
          type="button"
          variant="primaryOutline"
          className="w-full sm:w-auto"
          onClick={() => setAddOpen(true)}
        >
          <Icon name="Plus" size={14} className="mr-1.5" />
          Add contact
        </MainButton> : null}
      </div>

      {availableSavedContacts.length > 0 ? (
        <div className="mb-6">
          <div className="mb-2">
            <div className="text-xs font-semibold text-foreground">
              Saved contacts
            </div>
            <div className="text-xs text-foreground-muted">
              Contacts from your organization directory. Add them to make them
              visible to this event.
            </div>
          </div>
          <div className="bg-surface border border-dashed border-primary/40 rounded-lg overflow-hidden divide-y divide-rule">
            {availableSavedContacts.map((contact) => (
              <div
                key={contact.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-foreground">
                    {contact.name}
                  </div>
                  <div className="text-xs text-foreground-muted">
                    {contact.email}
                    {contact.role ? ` · ${contact.role}` : ""}
                  </div>
                </div>
                {canManageTeam ? <MainButton
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => {
                    add.mutate(
                      {
                        name: contact.name,
                        email: contact.email,
                        role: contact.role ?? undefined,
                      },
                      {
                        onSuccess: () =>
                          feedback.success(`${contact.name} added to this event`),
                        onError: (error) =>
                          feedback.error(
                            error,
                            "The contact could not be added to this event.",
                          ),
                      },
                    );
                  }}
                  isDisabled={add.isPending}
                >
                  Add to event
                </MainButton> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="text-foreground-muted text-sm py-8 text-center">
          Loading contacts…
        </div>
      ) : (
        <>
          {contacts.length === 0 && availableSavedContacts.length === 0 ? (
            <Empty className="bg-surface border border-border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon name="Users" size={20} />
                </EmptyMedia>
                <EmptyTitle>No client contacts added yet</EmptyTitle>
                <EmptyDescription>
                  Add client-side stakeholders who should have visibility into
                  this event.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : null}
          {contacts.length > 0 ? (
            <div className="bg-surface border border-border rounded-lg overflow-hidden divide-y divide-rule">
              {contacts.map((contact) => (
                <ClientContactRow
                  key={contact.id}
                  contact={contact}
                  eventId={eventId}
                  portalAccess={portalAccessByContactId.get(contact.id) ?? null}
                  canManageTeam={canManageTeam}
                />
              ))}
            </div>
          ) : null}
        </>
      )}

      {canManageTeam ? <ClientContactDialog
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
            {
              onSuccess: () => {
                setAddOpen(false);
                feedback.success(`${values.name} added as a client contact`);
              },
              onError: (error) =>
                feedback.error(error, "The client contact could not be added."),
            },
          );
        }}
      /> : null}
    </div>
  );
}
