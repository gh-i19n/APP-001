"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@eventorch/ui/components/field";
import { Input } from "@eventorch/ui/components/input";
import { PasswordInput } from "@eventorch/ui/components/password-input";

interface AuthFieldProps {
  name: string;
  label: string;
  type?: "text" | "email" | "password";
  autoComplete: string;
  placeholder?: string;
  description?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** One accessible form field shared by sign-in, registration, and recovery. */
export function AuthField({ name, label, type = "text", autoComplete, placeholder, description, disabled, autoFocus }: AuthFieldProps) {
  const { control, formState: { errors } } = useFormContext();
  const error = errors[name]?.message?.toString();
  const describedBy = [description && `${name}-description`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <Field data-invalid={Boolean(error)} className="gap-1.5">
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Controller name={name} control={control} render={({ field }) => {
        const props = {
          ...field,
          id: name,
          autoComplete,
          autoCapitalize: "none" as const,
          spellCheck: false,
          placeholder,
          disabled,
          autoFocus,
          inputMode: type === "email" ? ("email" as const) : undefined,
          "aria-invalid": Boolean(error),
          "aria-describedby": describedBy,
          className: "bg-surface text-sm",
        };
        return type === "password" ? <PasswordInput {...props} /> : <Input {...props} type={type} />;
      }} />
      {description ? <FieldDescription id={`${name}-description`} className="text-[10px]">{description}</FieldDescription> : null}
      {error ? <FieldError id={`${name}-error`} className="text-xs">{error}</FieldError> : null}
    </Field>
  );
}
