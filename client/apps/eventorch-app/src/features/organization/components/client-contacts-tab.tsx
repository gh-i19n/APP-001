"use client";

import {
  useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import {
  useAddClientContactMutation,
  useClientPortalAccess,
  useEventClientContacts,
  } from "@/features/event-workspace/services/event-client-contact.service";
import {
  ClientContactDialog,
  EMPTY_CONTACT_FORM,
  } from "@/features/organization/components/client-contact-dialog";
import { ClientContactRow } from "@/features/organization/components/client-contact-row";
import { useOrganizationClientContacts } from "@/features/organization/services/organization-client-contact.service";
import { feedback } from "@/infrastructure/services/feedback";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { MemberAvatar } from "@eventorch/ui/components/member-avatar";
import {
  ContentPanel,
  ContentPanelAction,
  ContentPanelBody,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
  } from "@eventorch/ui/components/content-panel";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import { useState } from "react";

export function ClientContactsTab({ eventId }: { readonly eventId: string }) {
  const { data: contacts = [], isLoading } = useEventClientContacts(eventId);
  const { data: accessRecords = [] } = useClientPortalAccess(eventId);
  const { data: savedContacts = [] } = useOrganizationClientContacts();
  const [addOpen, setAddOpen] = useState(false);
  const authorization = useEventAuthorization(eventId);
  const canManageTeam = canEventAction(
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
    <PageContainer className="pb-10 pt-5 lg:pb-14 lg:pt-6">
      {isLoading ? (
        <ContentPanel aria-label="Loading client contacts">
          <ContentPanelHeader>
            <LoadingSkeleton className="h-4 w-32" />
            <LoadingSkeleton className="h-3 w-72 max-w-full" />
          </ContentPanelHeader>
          <ContentPanelBody className="space-y-3 px-0">
            {[0, 1, 2].map((row) => (
              <div
                className="flex items-center gap-3 border-t border-border px-4 pt-3"
                key={row}
              >
                <LoadingSkeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <LoadingSkeleton className="h-3 w-40" />
                  <LoadingSkeleton className="h-3 w-56 max-w-full" />
                </div>
              </div>
            ))}
          </ContentPanelBody>
        </ContentPanel>
      ) : (
        <div className="space-y-6 mt-4">
          {availableSavedContacts.length > 0 ? (
            <ContentPanel>
              <ContentPanelHeader>
                <ContentPanelTitle>Saved contacts</ContentPanelTitle>
                <ContentPanelDescription>
                  Add contacts from your organization directory to this event.
                </ContentPanelDescription>
              </ContentPanelHeader>
              <ContentPanelBody className="px-0">
                <RecordTable containerClassName="rounded-md">
                  <RecordTableHeader>
                    <tr>
                      <RecordTableHeading>Contact</RecordTableHeading>
                      <RecordTableHeading>Role</RecordTableHeading>
                      <RecordTableHeading>
                        <span className="sr-only">Action</span>
                      </RecordTableHeading>
                    </tr>
                  </RecordTableHeader>
                  <tbody>
                    {availableSavedContacts.map((contact) => {
                      const initials = contact.name
                        .split(" ")
                        .map((part) => part[0] ?? "")
                        .slice(0, 2)
                        .join("")
                        .toUpperCase();
                      return (
                        <tr key={contact.id}>
                          <RecordTableCell>
                            <div className="flex min-w-0 items-center gap-3">
                              <MemberAvatar
                                className="border border-border"
                                decorative
                                fallbackClassName="text-xs font-semibold"
                                initials={initials}
                                name={contact.name}
                              />
                              <div className="min-w-0">
                                <div className="truncate font-medium">
                                  {contact.name}
                                </div>
                                <div className="truncate text-xs text-foreground-muted">
                                  {contact.email}
                                </div>
                              </div>
                            </div>
                          </RecordTableCell>
                          <RecordTableCell className="text-foreground-muted">
                            {contact.role || "Not specified"}
                          </RecordTableCell>
                          <RecordTableCell className="text-right">
                            {canManageTeam ? (
                              <ActionButton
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
                                        feedback.success(
                                          `${contact.name} added to this event`,
                                        ),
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
                                <Icon name="Add" size={13} className="mr-1.5" />
                                Add to event
                              </ActionButton>
                            ) : null}
                          </RecordTableCell>
                        </tr>
                      );
                    })}
                  </tbody>
                </RecordTable>
              </ContentPanelBody>
            </ContentPanel>
          ) : null}

          {contacts.length === 0 && availableSavedContacts.length === 0 ? (
            <EmptyState
              className="bg-surface border border-border"
              icon={<Icon name="People" size={20} />}
              title="No client contacts yet"
              description={
                canManageTeam
                  ? "Add the people who should receive client review requests for this event."
                  : "Ask an event manager to add the people who should receive client review requests for this event."
              }
              actions={
                canManageTeam ? (
                  <ActionButton type="button" onClick={() => setAddOpen(true)}>
                    <Icon name="Add" size={14} className="mr-1.5" />
                    Add client contact
                  </ActionButton>
                ) : undefined
              }
            />
          ) : null}
          {contacts.length > 0 ? (
            <ContentPanel className="bg-transparent p-0 border-none">
              <ContentPanelHeader>
                <ContentPanelTitle>Client contacts</ContentPanelTitle>
                <ContentPanelDescription>
                  {contacts.length}{" "}
                  {contacts.length === 1 ? "person" : "people"} saved for client
                  requests and event access.
                </ContentPanelDescription>
                {canManageTeam ? (
                  <ContentPanelAction>
                    <ActionButton
                      type="button"
                      variant="primary"
                      onClick={() => setAddOpen(true)}
                    >
                      <Icon name="Add" size={14} className="mr-1.5" />
                      Add contact
                    </ActionButton>
                  </ContentPanelAction>
                ) : null}
              </ContentPanelHeader>
              <ContentPanelBody className="px-0">
                <RecordTable containerClassName="rounded-md">
                  <RecordTableHeader>
                    <tr>
                      <RecordTableHeading>Contact</RecordTableHeading>
                      <RecordTableHeading>Role</RecordTableHeading>
                      <RecordTableHeading>Portal access</RecordTableHeading>
                      <RecordTableHeading>
                        <span className="sr-only">Actions</span>
                      </RecordTableHeading>
                    </tr>
                  </RecordTableHeader>
                  <tbody>
                    {contacts.map((contact) => (
                      <ClientContactRow
                        key={contact.id}
                        contact={contact}
                        eventId={eventId}
                        portalAccess={
                          portalAccessByContactId.get(contact.id) ?? null
                        }
                        canManageTeam={canManageTeam}
                      />
                    ))}
                  </tbody>
                </RecordTable>
              </ContentPanelBody>
            </ContentPanel>
          ) : null}
        </div>
      )}

      {canManageTeam ? (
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
              {
                onSuccess: () => {
                  setAddOpen(false);
                  feedback.success(`${values.name} added as a client contact`);
                },
                onError: (error) =>
                  feedback.error(
                    error,
                    "The client contact could not be added.",
                  ),
              },
            );
          }}
        />
      ) : null}
    </PageContainer>
  );
}
