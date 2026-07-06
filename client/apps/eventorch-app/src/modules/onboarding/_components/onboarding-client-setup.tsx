"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Alert, AlertDescription } from "@eventorch/ui/components/alert";
import {
  useAddOrganizationClientContactMutation,
  useOrganizationClientContacts,
} from "../../organization/services/organization-client-contact.service";

const CLIENT_ROLES = [
  "Executive sponsor",
  "Budget approver",
  "Brand approver",
  "Programme reviewer",
  "Read-only observer",
] as const;

export function OnboardingClientSetup() {
  const contacts = useOrganizationClientContacts();
  const addContact = useAddOrganizationClientContactMutation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("Executive sponsor");

  const canAdd = name.trim() && email.trim();

  function handleAdd() {
    if (!canAdd) return;
    addContact.mutate(
      {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role,
      },
      {
        onSuccess: () => {
          setName("");
          setEmail("");
        },
      },
    );
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="m-0 text-sm font-semibold text-ink">
          Save your client contacts
        </h2>
        <p className="m-0 mt-1 text-xs leading-relaxed text-ink-4">
          Build a reusable client directory now, then attach the right contacts
          to each event without retyping their details.
        </p>
      </div>

      {addContact.error ? (
        <Alert variant="destructive">
          <AlertDescription>{addContact.error.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          onChange={(event) => setName(event.target.value)}
          placeholder="Contact name"
          value={name}
        />
        <Input
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email address"
          type="email"
          value={email}
        />
        <Select onValueChange={setRole} value={role}>
          <SelectTrigger className="sm:col-span-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CLIENT_ROLES.map((clientRole) => (
              <SelectItem key={clientRole} value={clientRole}>
                {clientRole}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button
        disabled={!canAdd || addContact.isPending}
        onClick={handleAdd}
        size="sm"
        type="button"
        variant="outline"
      >
        <Icon name="Plus" size={14} />
        {addContact.isPending ? "Adding..." : "Add client contact"}
      </Button>

      {(contacts.data ?? []).length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {(contacts.data ?? []).map((contact) => (
            <span
              className="rounded-full border border-rule bg-eo-card px-3 py-1 text-xs text-ink"
              key={contact.id}
            >
              {contact.name}
              {contact.role ? ` · ${contact.role}` : ""}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
