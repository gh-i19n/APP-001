"use client";

import Link from "next/link";
import type { FieldType, Option } from "../../types/form-field";
import type { ReactNode } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { cn } from "../../lib/utils";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "../../primitives/field";
import { Input } from "../../primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../primitives/select";
import { Textarea } from "../../primitives/textarea";
import { PasswordInput } from "../password-input";
import { ComboboxControl } from "../combobox-control";
import { DatePicker } from "./date-picker/index";

interface FormFieldProps {
  name: string;
  label?: string;
  type?: FieldType;
  placeholder?: string;
  description?: ReactNode;
  descriptionClassName?: string;
  required?: boolean;
  hideRequiredIndicator?: boolean;
  disabled?: boolean;
  showForgotPasswordLink?: boolean;
  autoComplete?: string;
  autoCapitalize?: string;
  spellCheck?: boolean;
  autoFocus?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  readOnly?: boolean;
  options?: Option[];
  className?: string;
  containerClassName?: string;
  leftAddon?: ReactNode;
  rightAddon?: ReactNode;
  labelNode?: ReactNode;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  /** Additional props forwarded to the wrapper container */
  [dataAttr: `data-${string}`]: string | undefined;
}

/**
 * A single labelled form control wired into react-hook-form via `Controller`.
 * Renders the right underlying input for the given `type` (text, textarea,
 * select, date, password, etc.) and handles the shared bits every field
 * needs: label, required-indicator, validation error message, and
 * left/right addon slots. This is the one place field-level markup and error
 * display live, so individual forms don't reimplement it per field.
 */
export function FormField({
  label,
  name,
  type = "text",
  placeholder,
  description,
  descriptionClassName,
  required = false,
  hideRequiredIndicator = false,
  disabled = false,
  readOnly = false,
  options = [],
  className = "",
  containerClassName,
  leftAddon,
  rightAddon,
  labelNode,
  showForgotPasswordLink = false,
  autoComplete,
  autoCapitalize,
  spellCheck,
  autoFocus,
  inputMode,
  onChange,
  ...rest
}: FormFieldProps) {
  const {
    control,
    formState: { errors },
  } = useFormContext();
  const error = errors[name];
  const errorId = `${name}-error`;
  const descriptionId = `${name}-description`;

  const errorCls = error
    ? "ring-2 ring-danger"
    : "placeholder:text-xs! text-xs!";

  const describedBy =
    [description ? descriptionId : null, error ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      {label && (
        <div className="grid gap-1">
          <FieldLabel htmlFor={name}>
            {label}
            {required && !hideRequiredIndicator && (
              <span className="text-danger ml-0.5">*</span>
            )}
          </FieldLabel>
          {labelNode && (
            <div className="text-foreground-muted text-xs">{labelNode}</div>
          )}
        </div>
      )}

      <Controller
        name={name}
        control={control}
        render={({ field }) => {
          const shared = {
            id: name,
            "data-testid": name,
            placeholder,
            autoComplete,
            autoCapitalize,
            spellCheck,
            autoFocus,
            inputMode,
            disabled,
            readOnly,
            required,
            "aria-required": required || undefined,
            "aria-invalid": Boolean(error) || undefined,
            "aria-describedby": describedBy,
          };

          const fieldContent = (() => {
            switch (type) {
              case "combobox":
                return (
                  <ComboboxControl
                    id={name}
                    name={field.name}
                    label={label ?? name}
                    value={field.value == null ? "" : String(field.value)}
                    options={options}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    triggerRef={field.ref}
                    placeholder={placeholder}
                    disabled={disabled}
                    readOnly={readOnly}
                    required={required}
                    invalid={Boolean(error)}
                    describedBy={describedBy}
                    clearable={!required}
                  />
                );

              case "textarea":
                return (
                  <Textarea
                    {...field}
                    {...shared}
                    variant="inset"
                    className={cn("min-h-20 resize-y", errorCls)}
                  />
                );

              case "select": {
                const val = field.value == null ? "" : String(field.value);
                const key = `${options.map((o) => o.value).join("|")}::${val}`;
                return (
                  <Select
                    key={key}
                    value={val}
                    onValueChange={readOnly ? undefined : field.onChange}
                    disabled={disabled}
                  >
                    {/*
                      A read-only select must be unreachable, not merely
                      un-clickable. `pointer-events-none` alone stops the mouse
                      while leaving the trigger in the tab order and openable
                      with Enter or Space — so a keyboard user could still open
                      the list and pick a value the field is meant to forbid.
                      aria-disabled and tabIndex -1 close that, and also tell a
                      screen reader what the styling already tells everyone else.
                    */}
                    <SelectTrigger
                      id={name}
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      aria-disabled={readOnly || undefined}
                      aria-required={required || undefined}
                      aria-invalid={Boolean(error) || undefined}
                      aria-describedby={describedBy}
                      data-testid={name}
                      tabIndex={readOnly ? -1 : undefined}
                      variant="inset"
                      className={cn(
                        "w-full",
                        readOnly && "pointer-events-none opacity-100",
                        errorCls,
                      )}
                    >
                      <SelectValue
                        placeholder={placeholder ?? "Select a value"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              }

              case "number":
                return (
                  <Input
                    {...field}
                    {...shared}
                    type="number"
                    variant="inset"
                    className={errorCls}
                    value={field.value ?? ""}
                    onChange={(e) => {
                      const v = e.target.valueAsNumber;
                      field.onChange(Number.isNaN(v) ? undefined : v);
                    }}
                  />
                );

              case "password":
                return (
                  <section className="relative w-full">
                    <PasswordInput
                      {...field}
                      {...shared}
                      className={cn("pr-11", errorCls)}
                      onChange={(event) => {
                        field.onChange(event);
                        onChange?.(event);
                      }}
                    />
                    <div hidden={!showForgotPasswordLink} className="text-end">
                      <Link
                        href={`/forgot-password`}
                        className="hover:underline text-xs text-danger font-medium"
                      >
                        Forgot password?
                      </Link>
                    </div>
                  </section>
                );

              case "date":
                return (
                  <DatePicker
                    id={name}
                    value={field.value as string | undefined}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    triggerRef={field.ref}
                    placeholder={placeholder}
                    disabled={disabled}
                    required={required}
                    ariaInvalid={Boolean(error)}
                    ariaDescribedBy={error ? errorId : undefined}
                    className={errorCls}
                  />
                );

              case "tel":
                return (
                  <Input
                    {...field}
                    {...shared}
                    type="tel"
                    variant="inset"
                    className={errorCls}
                  />
                );

              default:
                return (
                  <Input
                    {...field}
                    {...shared}
                    type={type}
                    variant="inset"
                    className={errorCls}
                  />
                );
            }
          })();

          return (
            <div
              className={cn("flex items-center gap-2", containerClassName)}
              {...rest}
            >
              {leftAddon && (
                <div className="flex items-center">{leftAddon}</div>
              )}
              {fieldContent}
              {rightAddon && (
                <div className="flex items-center">{rightAddon}</div>
              )}
            </div>
          );
        }}
      />

      {description ? (
        <FieldDescription id={descriptionId} className={descriptionClassName}>
          {description}
        </FieldDescription>
      ) : null}
      {error ? (
        <FieldError id={errorId}>{error.message?.toString()}</FieldError>
      ) : null}
    </Field>
  );
}

export type { FieldType, FormFieldProps, Option };
