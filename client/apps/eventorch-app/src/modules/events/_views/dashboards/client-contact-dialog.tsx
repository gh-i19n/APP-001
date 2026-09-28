"use client";

import { MainButton } from "@eventorch/ui/lib/button/index";
import { cn } from "@eventorch/ui/lib/utils";
import { useEffect, useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Input } from "@eventorch/ui/components/input";
import { Field, FieldError, FieldLabel } from "@eventorch/ui/components/field";

const CLIENT_ROLES = [
  "Executive sponsor",
  "Budget approver",
  "Brand approver",
  "Programme reviewer",
  "Read-only observer",
] as const;

export interface ContactFormValues {
  name: string;
  email: string;
  role: string;
}

export const EMPTY_CONTACT_FORM: ContactFormValues = {
  name: "",
  email: "",
  role: "Read-only observer",
};

export function ClientContactFields({
  values,
  localError,
  onChange,
}: {
  readonly values: ContactFormValues;
  readonly localError: string | null;
  readonly onChange: (patch: Partial<ContactFormValues>) => void;
}) {
  return (
    <div className={cn("grid gap-3.5 py-1")}>
      <Field>
        <FieldLabel htmlFor="client-contact-name">Name *</FieldLabel>
        <Input
          id="client-contact-name"
          value={values.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="Full name"
          className={cn(
            "bg-surface border-border text-foreground placeholder:text-foreground-muted",
          )}
        />
      </Field>
      <Field data-invalid={localError ? "true" : undefined}>
        <FieldLabel htmlFor="client-contact-email">Email *</FieldLabel>
        <Input
          id="client-contact-email"
          type="email"
          aria-invalid={localError ? true : undefined}
          aria-describedby={
            localError ? "client-contact-email-error" : undefined
          }
          value={values.email}
          onChange={(e) => onChange({ email: e.target.value })}
          placeholder="email@example.com"
          className={cn(
            "bg-surface border-border text-foreground placeholder:text-foreground-muted",
          )}
        />
        {localError ? (
          <FieldError id="client-contact-email-error">
            {localError}
          </FieldError>
        ) : null}
      </Field>
      <Field>
        <FieldLabel htmlFor="client-contact-role">Role</FieldLabel>
        <Select value={values.role} onValueChange={(v) => onChange({ role: v })}>
          <SelectTrigger
            id="client-contact-role"
            className={cn(
              "w-full bg-surface border-border text-foreground",
            )}
          >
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
      </Field>
    </div>
  );
}

export function ClientContactDialog({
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

  /** Resets each dialog opening to the contact values supplied by its parent. */
  useEffect(() => {
    if (open) {
      setValues(initial);
      setLocalError(null);
    }
  }, [initial, open]);

  /** Updates one draft field and clears a local validation message. */
  function set(patch: Partial<ContactFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
    setLocalError(null);
  }

  const isEdit = initial.name !== "";
  const canSave =
    values.name.trim().length > 0 && values.email.trim().length > 0;

  /** Validates the minimal contact identity before delegating the save to its owner. */
  function handleSave() {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(values.email.trim())) {
      setLocalError("Enter a valid email address.");
      return;
    }
    onSave(values);
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit contact" : "Add client contact"}
      footer={
        <div className={cn("flex justify-end gap-2")}>
          <MainButton
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            isDisabled={saving}
          >
            Cancel
          </MainButton>
          <MainButton
            type="button"
            onClick={handleSave}
            isDisabled={!canSave || saving}
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add contact"}
          </MainButton>
        </div>
      }
    >
      <ClientContactFields
        values={values}
        localError={localError}
        onChange={set}
      />
    </AppDialog>
  );
}
