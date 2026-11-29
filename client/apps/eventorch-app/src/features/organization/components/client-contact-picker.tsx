"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { useState } from "react";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CLIENT_ROLES = [
  "Executive sponsor",
  "Budget approver",
  "Brand approver",
  "Programme reviewer",
  "Read-only observer",
] as const;

export interface ClientContact {
  readonly name: string;
  readonly email: string;
  readonly role: string;
}

export interface ClientContactPickerProps {
  readonly value: readonly ClientContact[];
  readonly onChange: (contacts: ClientContact[]) => void;
}

export function ClientContactPicker({
  value,
  onChange,
}: ClientContactPickerProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("Read-only observer");
  const [error, setError] = useState<string | null>(null);

  function addContact() {
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedName || !normalizedEmail) {
      setError("Enter a contact name and email address.");
      return;
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (
      value.some(
        (contact) => contact.email.trim().toLowerCase() === normalizedEmail,
      )
    ) {
      setError("This client contact has already been added.");
      return;
    }
    onChange([
      ...value,
      { name: normalizedName, email: normalizedEmail, role },
    ]);
    setName("");
    setEmail("");
    setError(null);
  }

  function removeContact(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <FormControl className="col-span-1">
          <FormControlLabel className="sr-only" htmlFor="client-contact-name">
            Contact name
          </FormControlLabel>
          <TextInput
            id="client-contact-name"
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="Contact name"
            value={name}
          />
        </FormControl>
        <FormControl className="col-span-1">
          <FormControlLabel className="sr-only" htmlFor="client-contact-email">
            Email address
          </FormControlLabel>
          <TextInput
            id="client-contact-email"
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addContact();
              }
            }}
            placeholder="Email address"
            type="email"
            value={email}
          />
        </FormControl>
      </div>
      <div className="flex items-center gap-2">
        <FormControl className="flex-1">
          <FormControlLabel className="sr-only" htmlFor="client-contact-role">
            Contact role
          </FormControlLabel>
          <SelectControl onValueChange={setRole} value={role}>
            <SelectControlTrigger
              id="client-contact-role"
              className="w-full shadow-none"
              aria-label="Contact role"
            >
              <SelectControlValue />
            </SelectControlTrigger>
            <SelectControlContent>
              {CLIENT_ROLES.map((r) => (
                <SelectControlItem key={r} value={r}>
                  {r}
                </SelectControlItem>
              ))}
            </SelectControlContent>
          </SelectControl>
        </FormControl>
        <ActionButton
          isDisabled={!name.trim() || !email.trim()}
          onClick={addContact}
          size="sm"
          type="button"
          variant="outline"
          className="h-12"
        >
          <Icon name="Add" size={14} />
          Add contact
        </ActionButton>
      </div>

      {error ? <p className="text-xs text-danger m-0">{error}</p> : null}

      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((contact, index) => (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-light"
              key={contact.email}
            >
              <span className="font-light text-foreground">{contact.name}</span>
              <span className="text-foreground-muted text-xs">
                {contact.role}
              </span>
              <ActionButton
                ariaLabel={`Remove ${contact.name}`}
                className="ml-0.5 size-4 rounded-full p-0 text-foreground-muted shadow-none hover:bg-border hover:text-foreground"
                icon={<Icon name="CloseCircle" size={10} />}
                isIconOnly
                onClick={() => removeContact(index)}
                type="button"
                variant="ghost"
              />
            </span>
          ))}
        </div>
      ) : (
        <p className="text-foreground-muted text-xs">
          No client contacts added yet.
        </p>
      )}
    </div>
  );
}
