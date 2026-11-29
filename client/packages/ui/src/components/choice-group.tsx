"use client";

import { RadioGroup, RadioGroupItem } from "../primitives/radio-group";
import { cn } from "../lib/utils";
import type { ReactNode } from "react";

export interface ChoiceGroupOption {
  readonly value: string;
  readonly label: ReactNode;
  readonly disabled?: boolean;
}

/** Accessible labelled radio choices with a consistent option layout. */
export function ChoiceGroup({
  id,
  labelledBy,
  value,
  onValueChange,
  options,
  className,
  optionClassName,
  disabled,
}: {
  readonly id: string;
  readonly labelledBy?: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly options: readonly ChoiceGroupOption[];
  readonly className?: string;
  readonly optionClassName?: string;
  readonly disabled?: boolean;
}) {
  return (
    <RadioGroup
      aria-labelledby={labelledBy}
      className={cn("grid gap-2", className)}
      disabled={disabled}
      id={id}
      onValueChange={onValueChange}
      value={value}
    >
      {options.map((option) => (
        <label
          className={cn(
            "flex cursor-pointer items-center gap-2 text-sm text-foreground-muted",
            option.disabled && "cursor-not-allowed opacity-50",
            optionClassName,
          )}
          htmlFor={`${id}-${option.value}`}
          key={option.value}
        >
          <RadioGroupItem
            disabled={option.disabled}
            id={`${id}-${option.value}`}
            value={option.value}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </RadioGroup>
  );
}
