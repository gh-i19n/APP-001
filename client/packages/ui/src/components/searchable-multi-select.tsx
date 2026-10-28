"use client";

import { CheckIcon } from "@eventorch/icons/glyphs";
import { cn } from "../lib/utils";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../primitives/command";
import { ActionButton } from "./action-button";
import { PopoverPanel } from "./popover-panel";

export interface SearchableMultiSelectItem {
  readonly value: string;
  readonly label: string;
}

/** Searchable multi-recipient picker with stable selected-value and empty states. */
export function SearchableMultiSelect({
  label,
  placeholder = "Select options",
  emptyMessage = "No matching options.",
  items,
  selectedValues,
  onChange,
  disabled = false,
  className,
}: {
  readonly label: string;
  readonly placeholder?: string;
  readonly emptyMessage?: string;
  readonly items: readonly SearchableMultiSelectItem[];
  readonly selectedValues: readonly string[];
  readonly onChange: (values: string[]) => void;
  readonly disabled?: boolean;
  readonly className?: string;
}) {
  const selectedLabels = items
    .filter((item) => selectedValues.includes(item.value))
    .map((item) => item.label);
  const toggle = (value: string) => {
    onChange(
      selectedValues.includes(value)
        ? selectedValues.filter((current) => current !== value)
        : [...selectedValues, value],
    );
  };

  return (
    <PopoverPanel
      align="start"
      contentClassName="w-72 p-0"
      trigger={
        <ActionButton
          aria-haspopup="listbox"
          className={cn(
            "h-10 w-full justify-between text-left font-normal",
            className,
          )}
          isDisabled={disabled}
          type="button"
          variant="outline"
        >
          <span className="min-w-0 truncate">
            {selectedLabels.length ? selectedLabels.join(", ") : placeholder}
          </span>
          <span
            aria-hidden="true"
            className="ml-2 shrink-0 text-foreground-muted"
          >
            {selectedValues.length}
          </span>
        </ActionButton>
      }
    >
      <Command>
        <CommandInput
          aria-label={`Search ${label.toLocaleLowerCase()}`}
          placeholder={`Search ${label.toLocaleLowerCase()}`}
        />
        <CommandList>
          <CommandEmpty>{emptyMessage}</CommandEmpty>
          <CommandGroup>
            {items.map((item) => {
              const selected = selectedValues.includes(item.value);
              return (
                <CommandItem
                  key={item.value}
                  onSelect={() => toggle(item.value)}
                  value={item.label}
                >
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {selected ? (
                    <CheckIcon aria-hidden="true" className="size-4" />
                  ) : null}
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </Command>
    </PopoverPanel>
  );
}
