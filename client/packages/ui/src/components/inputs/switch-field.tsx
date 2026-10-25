"use client";

import type { ReactNode } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { cn } from "../../lib/utils";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "../../primitives/field";
import { Switch } from "../../primitives/switch";

interface SwitchFieldProps {
  name: string;
  label?: string | ReactNode;
  labelClassName?: string;
  description?: string;
  required?: boolean;
  hideRequiredIndicator?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  onChange?: (checked: boolean) => void;
}

export function SwitchField({
  label,
  labelClassName,
  name,
  description,
  required = false,
  hideRequiredIndicator = false,
  disabled = false,
  readOnly = false,
  className,
  onChange,
}: SwitchFieldProps) {
  const {
    control,
    formState: { errors },
  } = useFormContext();
  const error = errors[name];
  const describedBy =
    [description ? `${name}-description` : null, error ? `${name}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <Field
      orientation="horizontal"
      className={className}
      data-invalid={Boolean(error)}
    >
      <FieldContent>
        {label && (
          <FieldLabel
            htmlFor={`${name}-switch`}
            className={cn("font-medium", labelClassName)}
          >
            {label}
            {required && !hideRequiredIndicator && (
              <span className="text-danger ml-0.5">*</span>
            )}
          </FieldLabel>
        )}
        {description ? (
          <FieldDescription id={`${name}-description`}>
            {description}
          </FieldDescription>
        ) : null}
        {error ? (
          <FieldError id={`${name}-error`}>
            {error.message?.toString()}
          </FieldError>
        ) : null}
      </FieldContent>

      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <Switch
            id={`${name}-switch`}
            checked={!!field.value}
            onCheckedChange={(checked: boolean) => {
              if (readOnly) return;
              field.onChange(checked);
              onChange?.(checked);
            }}
            disabled={disabled || readOnly}
            aria-required={required || undefined}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={cn(error && "border-danger", "shrink-0")}
          />
        )}
      />
    </Field>
  );
}

export type { SwitchFieldProps };
