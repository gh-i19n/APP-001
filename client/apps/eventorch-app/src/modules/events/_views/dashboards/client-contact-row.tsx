"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useUpdateClientContactMutation,
  useRemoveClientContactMutation,
  type EventClientContact,
} from "../../services/event-client-contact.service";
import { ClientContactDialog } from "./client-contact-dialog";

export function ClientContactRow({
  contact,
  eventId,
}: {
  readonly contact: EventClientContact;
  readonly eventId: string;
}) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateClientContactMutation(eventId);
  const remove = useRemoveClientContactMutation(eventId);

  const initials = contact.name
    .split(" ")
    .map((n) => n[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-paper sm:flex-nowrap sm:px-4 sm:py-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
          {initials}
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-ink truncate">
            {contact.name}
          </div>
          {contact.email ? (
            <div className="text-xs text-ink-4 truncate">{contact.email}</div>
          ) : null}
        </div>
        {contact.role ? (
          <span className="text-xs text-ink-4 bg-paper-2 border border-rule rounded px-1.5 py-0.5 shrink-0">
            {contact.role}
          </span>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Contact actions"
              className="grid h-9 w-9 place-items-center rounded text-ink-4 transition-colors hover:bg-eo-card hover:text-ink sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Icon name="MoreHorizontal" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditing(true)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(contact.id)}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ClientContactDialog
        open={editing}
        onOpenChange={(open) => {
          if (!open) setEditing(false);
        }}
        initial={{
          name: contact.name,
          email: contact.email,
          role: contact.role ?? "Read-only observer",
        }}
        saving={update.isPending}
        onSave={(values) => {
          update.mutate(
            {
              contactId: contact.id,
              name: values.name,
              email: values.email,
              role: values.role,
            },
            { onSuccess: () => setEditing(false) },
          );
        }}
      />
    </>
  );
}
