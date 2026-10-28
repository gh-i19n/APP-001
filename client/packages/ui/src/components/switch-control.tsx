"use client";

import { cn } from "../lib/utils";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "../primitives/field";
import { Switch } from "../primitives/switch";

/** Controlled setting field with a stable label, description, and read-only state. */
export function SwitchControl({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  disabled = false,
  readOnly = false,
  required = false,
  className,
}: {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly required?: boolean;
  readonly className?: string;
}) {
  return (
    <Field
      className={cn("justify-between gap-4", className)}
      orientation="horizontal"
    >
      <FieldContent>
        <FieldLabel className="font-medium" htmlFor={id}>
          {label}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </FieldLabel>
        {description ? (
          <FieldDescription>{description}</FieldDescription>
        ) : null}
      </FieldContent>
      <Switch
        aria-required={required || undefined}
        checked={checked}
        disabled={disabled || readOnly}
        id={id}
        onCheckedChange={(value) => {
          if (!readOnly) onCheckedChange(value);
        }}
      />
    </Field>
  );
}
