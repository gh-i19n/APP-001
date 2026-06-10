"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useEventClientContacts,
  useAddClientContactMutation,
  useUpdateClientContactMutation,
  useRemoveClientContactMutation,
  type EventClientContact,
} from "../../services/event-client-contact.service";

const CLIENT_ROLES = [
  "Executive sponsor",
  "Budget approver",
  "Brand approver",
  "Programme reviewer",
  "Read-only observer",
] as const;

interface ContactFormValues {
  name: string;
  email: string;
  role: string;
}

const EMPTY_FORM: ContactFormValues = {
  name: "",
  email: "",
  role: "Read-only observer",
};

function ContactDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSave,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initial: ContactFormValues;
  readonly saving: boolean;
  readonly onSave: (values: ContactFormValues) => void;
}) {
  const [values, setValues] = useState<ContactFormValues>(initial);
  const [localError, setLocalError] = useState<string | null>(null);

  function set(patch: Partial<ContactFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
    setLocalError(null);
  }

  const isEdit = initial.name !== "";
  const canSave =
    values.name.trim().length > 0 && values.email.trim().length > 0;

  function handleSave() {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(values.email.trim())) {
      setLocalError("Enter a valid email address.");
      return;
    }
    onSave(values);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-paper border-rule">
        <DialogHeader>
          <DialogTitle className="text-ink font-serif text-2xl font-medium leading-tight">
            {isEdit ? "Edit contact" : "Add client contact"}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-3.5 py-1">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Name *
            </label>
            <Input
              value={values.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Full name"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Email *
            </label>
            <Input
              type="email"
              value={values.email}
              onChange={(e) => set({ email: e.target.value })}
              placeholder="email@example.com"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Role
            </label>
            <Select value={values.role} onValueChange={(v) => set({ role: v })}>
              <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CLIENT_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {localError ? (
            <p className="text-xs text-danger">{localError}</p>
          ) : null}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={!canSave || saving}
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add contact"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ContactRow({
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

      <ContactDialog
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

export function ClientContactsTab({ eventId }: { readonly eventId: string }) {
  const { data: contacts = [], isLoading } = useEventClientContacts(eventId);
  const [addOpen, setAddOpen] = useState(false);
  const add = useAddClientContactMutation(eventId);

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
            <ContactRow key={contact.id} contact={contact} eventId={eventId} />
          ))}
        </div>
      )}

      <ContactDialog
        open={addOpen}
        onOpenChange={(open) => {
          if (!open) setAddOpen(false);
        }}
        initial={EMPTY_FORM}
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
