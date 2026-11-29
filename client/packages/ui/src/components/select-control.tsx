"use client";

import * as React from "react";
import { cn } from "../lib/utils";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../primitives/select";

interface SelectControlContextValue {
  readonly invalid: boolean;
  readonly required: boolean;
}
const SelectControlContext = React.createContext<SelectControlContextValue>({
  invalid: false,
  required: false,
});

/** Controlled select root that shares disabled and validation state with its parts. */
export function SelectControl({
  invalid = false,
  required = false,
  children,
  ...properties
}: React.ComponentProps<typeof Select> & {
  readonly invalid?: boolean;
  readonly required?: boolean;
}) {
  return (
    <SelectControlContext.Provider value={{ invalid, required }}>
      <Select {...properties}>{children}</Select>
    </SelectControlContext.Provider>
  );
}

/** Trigger with a consistent full-width hit area and root validation state. */
export function SelectControlTrigger({
  className,
  ...properties
}: React.ComponentProps<typeof SelectTrigger>) {
  const state = React.useContext(SelectControlContext);
  return (
    <SelectTrigger
      aria-invalid={state.invalid || undefined}
      aria-required={state.required || undefined}
      className={cn(
        "w-full min-w-0",
        state.invalid && "border-danger",
        className,
      )}
      {...properties}
    />
  );
}

/** Shared select value display. */
export function SelectControlValue(
  properties: React.ComponentProps<typeof SelectValue>,
) {
  return <SelectValue {...properties} />;
}

/** Bounded option menu that fits narrow screens and long option lists. */
export function SelectControlContent({
  className,
  ...properties
}: React.ComponentProps<typeof SelectContent>) {
  return (
    <SelectContent className={cn("max-h-80", className)} {...properties} />
  );
}

/** Option row with a predictable touch target and truncation behavior. */
export function SelectControlItem({
  className,
  ...properties
}: React.ComponentProps<typeof SelectItem>) {
  return <SelectItem className={cn("min-h-9", className)} {...properties} />;
}

/** Grouped options with standardized label spacing. */
export function SelectControlGroup({
  className,
  ...properties
}: React.ComponentProps<typeof SelectGroup>) {
  return <SelectGroup className={cn("min-w-0", className)} {...properties} />;
}
