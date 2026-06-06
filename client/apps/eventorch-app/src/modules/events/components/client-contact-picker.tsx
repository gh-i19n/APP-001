"use client";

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
import { useState } from "react";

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

export function ClientContactPicker({ value, onChange }: ClientContactPickerProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("Read-only observer");

  function addContact() {
    if (!name.trim() || !email.trim()) return;
    onChange([
      ...value,
      { name: name.trim(), email: email.trim(), role },
    ]);
    setName("");
    setEmail("");
  }

  function removeContact(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      <div className={`flex justify-end`}>
        <Button
          disabled={!name || !email}
          onClick={addContact}
          size="sm"
          type="button"
          variant="outline"
          className={``}
        >
          <Icon name="Plus" size={14} />
          Add
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-1">
          <Input
            className="h-12!"
            onChange={(e) => setName(e.target.value)}
            placeholder="Contact name"
            value={name}
          />
        </div>
        <div className="col-span-1">
          <Input
            className="h-12!"
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            type="email"
            value={email}
          />
        </div>
      </div>
      <div className="w-1/2">
        <Select onValueChange={setRole} value={role}>
          <SelectTrigger className="w-full h-12! shadow-none">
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

      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((contact, index) => (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-eo-card px-2.5 py-1 text-[13px]"
              key={index}
            >
              <span className="font-medium text-ink">{contact.name}</span>
              <span className="text-ink-4 text-[12px]">{contact.role}</span>
              <button
                className="ml-0.5 grid size-4 place-items-center rounded-full text-ink-4 hover:bg-rule hover:text-ink transition-colors"
                onClick={() => removeContact(index)}
                type="button"
              >
                <Icon name="CloseCircle" size={10} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-ink-4 text-[13px]">No client contacts added yet.</p>
      )}
    </div>
  );
}
