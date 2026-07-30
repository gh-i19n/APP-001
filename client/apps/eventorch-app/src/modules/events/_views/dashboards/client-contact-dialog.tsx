"use client";

import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button/index";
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

export function ClientContactDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSave,
  error,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initial: ContactFormValues;
  readonly saving: boolean;
  readonly onSave: (values: ContactFormValues) => void;
  readonly error?: string | null;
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
        <div className="flex justify-end gap-2">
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
        {error ? (
          <Alert className="border-danger bg-danger-tint/30 text-danger">
            <AlertTitle>Unable to add client contact</AlertTitle>
            <AlertDescription className="text-danger">{error}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    </AppDialog>
  );
}
