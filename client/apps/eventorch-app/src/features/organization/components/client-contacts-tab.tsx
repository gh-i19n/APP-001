"use client";

import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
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
import { Avatar, AvatarFallback } from "@eventorch/ui/primitives/avatar";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/primitives/card";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/primitives/table";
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
        <Card aria-label="Loading client contacts">
          <CardHeader>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-72 max-w-full" />
          </CardHeader>
          <CardContent className="space-y-3 px-0">
            {[0, 1, 2].map((row) => (
              <div
                className="flex items-center gap-3 border-t border-border px-4 pt-3"
                key={row}
              >
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6 mt-4">
          {availableSavedContacts.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Saved contacts</CardTitle>
                <CardDescription>
                  Add contacts from your organization directory to this event.
                </CardDescription>
              </CardHeader>
              <CardContent className="px-0">
                <Table containerClassName="rounded-md">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Contact</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>
                        <span className="sr-only">Action</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {availableSavedContacts.map((contact) => {
                      const initials = contact.name
                        .split(" ")
                        .map((part) => part[0] ?? "")
                        .slice(0, 2)
                        .join("")
                        .toUpperCase();
                      return (
                        <TableRow key={contact.id}>
                          <TableCell>
                            <div className="flex min-w-0 items-center gap-3">
                              <Avatar className="border border-border">
                                <AvatarFallback className="text-xs font-semibold">
                                  {initials}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="truncate font-medium">
                                  {contact.name}
                                </div>
                                <div className="truncate text-xs text-foreground-muted">
                                  {contact.email}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-foreground-muted">
                            {contact.role || "Not specified"}
                          </TableCell>
                          <TableCell className="text-right">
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
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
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
            <Card className="bg-transparent p-0 border-none">
              <CardHeader>
                <CardTitle>Client contacts</CardTitle>
                <CardDescription>
                  {contacts.length}{" "}
                  {contacts.length === 1 ? "person" : "people"} saved for client
                  requests and event access.
                </CardDescription>
                {canManageTeam ? (
                  <CardAction>
                    <ActionButton
                      type="button"
                      variant="primary"
                      onClick={() => setAddOpen(true)}
                    >
                      <Icon name="Add" size={14} className="mr-1.5" />
                      Add contact
                    </ActionButton>
                  </CardAction>
                ) : null}
              </CardHeader>
              <CardContent className="px-0">
                <Table containerClassName="rounded-md">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Contact</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Portal access</TableHead>
                      <TableHead>
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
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
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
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
