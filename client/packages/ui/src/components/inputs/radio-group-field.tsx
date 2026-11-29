"use client";

import { Controller, useFormContext } from "react-hook-form";
import { cn } from "../../lib/utils";
import { Field, FieldError, FieldLabel } from "../../primitives/field";
import { Label } from "../../primitives/label";
import { RadioGroup, RadioGroupItem } from "../../primitives/radio-group";

export interface RadioGroupFieldOption {
  readonly value: string;
  readonly label: string;
}

export interface RadioGroupFieldProps {
  readonly name: string;
  readonly label?: string;
  readonly options: readonly RadioGroupFieldOption[];
  readonly required?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
}

export function RadioGroupField({
  name,
  label,
  options,
  required = false,
  disabled = false,
  className,
}: RadioGroupFieldProps) {
  const {
    control,
    formState: { errors },
  } = useFormContext();
  const error = errors[name];

  return (
    <Field className={cn(className)} data-invalid={Boolean(error)}>
      {label ? (
        <FieldLabel id={`${name}-label`}>
          {label}
          {required ? <span className="text-danger ml-0.5">*</span> : null}
        </FieldLabel>
      ) : null}
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <RadioGroup
            value={field.value == null ? "" : String(field.value)}
            onValueChange={field.onChange}
            disabled={disabled}
            className="flex flex-wrap gap-3"
            aria-labelledby={label ? `${name}-label` : undefined}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${name}-error` : undefined}
          >
            {options.map((option) => {
              const id = `${name}-${option.value}`;
              return (
                <div key={option.value} className="flex items-center gap-2">
                  <RadioGroupItem id={id} value={option.value} />
                  <Label htmlFor={id} className="font-normal">
                    {option.label}
                  </Label>
                </div>
              );
            })}
          </RadioGroup>
        )}
      />
      {error ? (
        <FieldError id={`${name}-error`}>
          {error.message?.toString()}
        </FieldError>
      ) : null}
    </Field>
  );
}
