"use client";

import * as React from "react";
import { cn } from "../lib/utils";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "../primitives/field";
import { Input } from "../primitives/input";
import { Textarea } from "../primitives/textarea";
import { Checkbox } from "../primitives/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../primitives/select";

type FormControlProperties = React.ComponentProps<typeof Field> & {
  readonly label?: React.ReactNode;
  readonly htmlFor?: string;
  readonly description?: React.ReactNode;
  readonly error?: React.ReactNode;
  readonly required?: boolean;
};

/** Shared field layout for controls outside a react-hook-form context. */
export function FormControl({
  label,
  htmlFor,
  description,
  error,
  required = false,
  orientation = "vertical",
  className,
  children,
  ...fieldProperties
}: FormControlProperties) {
  return (
    <Field
      className={cn(
        orientation === "horizontal" && "flex-row items-center justify-between",
        className,
      )}
      data-invalid={Boolean(error)}
      {...fieldProperties}
    >
      {label ? (
        <FieldLabel className="font-medium" htmlFor={htmlFor}>
          {label}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </FieldLabel>
      ) : null}
      {children}
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {error ? <FieldError role="alert">{error}</FieldError> : null}
    </Field>
  );
}

/** Standard field label used with FormControl and a shared control composition. */
export function FormControlLabel({
  className,
  children,
  required = false,
  ...properties
}: React.ComponentProps<typeof FieldLabel> & { readonly required?: boolean }) {
  return (
    <FieldLabel className={cn("font-medium", className)} {...properties}>
      {children}
      {required ? <span className="ml-0.5 text-danger">*</span> : null}
    </FieldLabel>
  );
}

/** Shared supporting copy that preserves the field's semantic description. */
export function FormControlDescription({
  className,
  ...properties
}: React.ComponentProps<typeof FieldDescription>) {
  return (
    <FieldDescription
      className={cn("text-xs text-foreground-muted", className)}
      {...properties}
    />
  );
}

/** Shared field validation message announced when a control is invalid. */
export function FormControlError({
  className,
  ...properties
}: React.ComponentProps<typeof FieldError>) {
  return (
    <FieldError
      className={cn("text-xs", className)}
      role="alert"
      {...properties}
    />
  );
}

/** Standard spacing for related form controls. */
export function FormControlGroup({
  className,
  ...properties
}: React.ComponentProps<typeof FieldGroup>) {
  return <FieldGroup className={cn("gap-4", className)} {...properties} />;
}

/** Semantic fieldset for a related set of controls. */
export function FormControlSet({
  className,
  ...properties
}: React.ComponentProps<typeof FieldSet>) {
  return <FieldSet className={cn("min-w-0", className)} {...properties} />;
}

/** Standard legend for a FormControlSet. */
export function FormControlLegend({
  className,
  ...properties
}: React.ComponentProps<typeof FieldLegend>) {
  return (
    <FieldLegend
      className={cn("text-sm font-semibold", className)}
      {...properties}
    />
  );
}

/** Standard content wrapper for a label, hint, and error beside a control. */
export function FormControlContent({
  className,
  ...properties
}: React.ComponentProps<typeof FieldContent>) {
  return <FieldContent className={cn("min-w-0", className)} {...properties} />;
}

export interface TextInputProperties extends React.ComponentProps<
  typeof Input
> {
  readonly invalid?: boolean;
}

/** Standard text input with the shared inset treatment and invalid state. */
export function TextInput({
  className,
  invalid = false,
  ...properties
}: TextInputProperties) {
  return (
    <Input
      aria-invalid={invalid || properties["aria-invalid"] || undefined}
      className={cn("text-xs", invalid && "ring-2 ring-danger", className)}
      variant="inset"
      {...properties}
    />
  );
}

export interface TextAreaInputProperties extends React.ComponentProps<
  typeof Textarea
> {
  readonly invalid?: boolean;
}

/** Standard multiline field with consistent sizing, resize, and error styling. */
export function TextAreaInput({
  className,
  invalid = false,
  ...properties
}: TextAreaInputProperties) {
  return (
    <Textarea
      aria-invalid={invalid || properties["aria-invalid"] || undefined}
      className={cn(
        "min-h-20 resize-y text-xs",
        invalid && "ring-2 ring-danger",
        className,
      )}
      variant="inset"
      {...properties}
    />
  );
}

export interface SelectFieldOption {
  readonly value: string;
  readonly label: React.ReactNode;
  readonly disabled?: boolean;
}

export interface SelectFieldProperties extends Omit<
  FormControlProperties,
  "children"
> {
  readonly id: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly options: readonly SelectFieldOption[];
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly triggerClassName?: string;
}

/** Labelled select whose option list and accessibility states stay consistent. */
export function SelectField({
  id,
  value,
  onValueChange,
  options,
  placeholder,
  disabled,
  triggerClassName,
  label,
  description,
  error,
  required,
  className,
}: SelectFieldProperties) {
  return (
    <FormControl
      className={className}
      description={description}
      error={error}
      htmlFor={id}
      label={label}
      required={required}
    >
      <Select disabled={disabled} onValueChange={onValueChange} value={value}>
        <SelectTrigger
          aria-invalid={Boolean(error) || undefined}
          aria-required={required || undefined}
          className={cn("w-full", triggerClassName)}
          id={id}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              disabled={option.disabled}
              key={option.value}
              value={option.value}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormControl>
  );
}

export interface CheckboxFieldProperties extends Omit<
  FormControlProperties,
  "children" | "htmlFor"
> {
  readonly id: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly disabled?: boolean;
}

/** A labelled checkbox field with a stable hit target and validation state. */
export function CheckboxField({
  id,
  checked,
  onCheckedChange,
  disabled,
  label,
  description,
  error,
  required,
  className,
}: CheckboxFieldProperties) {
  return (
    <Field
      className={cn("flex-row items-start gap-3", className)}
      data-invalid={Boolean(error)}
    >
      <Checkbox
        aria-invalid={Boolean(error) || undefined}
        checked={checked}
        disabled={disabled}
        id={id}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <div className="min-w-0 space-y-1">
        {label ? (
          <FormControlLabel htmlFor={id} required={required}>
            {label}
          </FormControlLabel>
        ) : null}
        {description ? (
          <FormControlDescription>{description}</FormControlDescription>
        ) : null}
        {error ? <FormControlError>{error}</FormControlError> : null}
      </div>
    </Field>
  );
}

/** Standalone checkbox control with a consistent target and explicit name. */
export function CheckboxControl({
  className,
  "aria-label": ariaLabel,
  ...properties
}: React.ComponentProps<typeof Checkbox>) {
  return (
    <Checkbox
      aria-label={ariaLabel}
      className={cn("shrink-0", className)}
      {...properties}
    />
  );
}

export type { FormControlProperties };
