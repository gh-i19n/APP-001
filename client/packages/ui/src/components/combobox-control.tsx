"use client";

import { Icon } from "@eventorch/icons";
import { useId, useState, type Ref } from "react";
import { cn } from "../lib/utils";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../primitives/command";
import { Popover, PopoverContent, PopoverTrigger } from "../primitives/popover";
import type { Option } from "../types/form-field";
import { ActionButton } from "./action-button";

interface ComboboxControlProperties {
  readonly id: string;
  readonly name?: string;
  readonly label: string;
  readonly value: string;
  readonly options: readonly Option[];
  readonly onValueChange: (value: string) => void;
  readonly onBlur?: () => void;
  readonly triggerRef?: Ref<HTMLButtonElement>;
  readonly placeholder?: string;
  readonly searchPlaceholder?: string;
  readonly emptyMessage?: string;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly required?: boolean;
  readonly invalid?: boolean;
  readonly describedBy?: string;
  readonly clearable?: boolean;
  readonly className?: string;
}

function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

/** Searchable single selection with bounded results, keyboard navigation and form focus. */
export function ComboboxControl({
  id,
  name,
  label,
  value,
  options,
  onValueChange,
  onBlur,
  triggerRef,
  placeholder = "Select an option",
  searchPlaceholder = `Search ${label.toLocaleLowerCase()}…`,
  emptyMessage = "No matching options.",
  disabled = false,
  readOnly = false,
  required = false,
  invalid = false,
  describedBy,
  clearable = false,
  className,
}: ComboboxControlProperties) {
  const [open, setOpen] = useState(false);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null,
  );
  const panelId = useId();
  const selected = options.find((option) => option.value === value);
  const isOpen = open && !disabled && !readOnly;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const trigger = document.getElementById(id);
      setPortalContainer(
        trigger?.closest<HTMLElement>('[data-slot="dialog-content"]') ?? null,
      );
    }
    setOpen(nextOpen);
  }

  function choose(nextValue: string) {
    if (disabled || readOnly) return;
    onValueChange(nextValue);
    setOpen(false);
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <ActionButton
          ref={triggerRef}
          id={id}
          name={name}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          aria-haspopup="dialog"
          aria-required={required || undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-disabled={readOnly || undefined}
          isDisabled={disabled}
          tabIndex={readOnly ? -1 : undefined}
          onBlur={onBlur}
          className={cn(
            "h-9 w-full min-w-0 justify-between gap-2 bg-surface-subtle text-left text-xs font-normal",
            !value && "text-foreground-muted",
            readOnly && "pointer-events-none",
            invalid && "ring-2 ring-danger",
            className,
          )}
        >
          <span className="min-w-0 flex-1 truncate">
            {selected?.label ?? (value || placeholder)}
          </span>
          <Icon name="ChevronsUpDown" size={14} aria-hidden="true" />
        </ActionButton>
      </PopoverTrigger>
      <PopoverContent
        id={panelId}
        portalContainer={portalContainer}
        aria-label={`Choose ${label.toLocaleLowerCase()}`}
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[min(22rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] p-0"
      >
        <Command
          label={searchPlaceholder}
          defaultValue={value || undefined}
          filter={(optionValue, search, keywords = []) => {
            const text = normalizeSearch([optionValue, ...keywords].join(" "));
            return text.includes(normalizeSearch(search).trim()) ? 1 : 0;
          }}
          className="[&_[data-slot=command-input-wrapper]]:border-0 [&_[data-slot=command-input-wrapper]]:focus-within:ring-0"
        >
          <CommandInput
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            className="my-1 h-8 px-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          />
          <CommandList
            className="overscroll-contain"
            style={{
              maxHeight:
                "min(18rem, calc(var(--radix-popover-content-available-height) - 3rem))",
            }}
          >
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {clearable && !required ? (
                <CommandItem
                  value={`${panelId}-clear`}
                  onSelect={() => choose("")}
                >
                  <span className="flex-1">Not set</span>
                  {!value ? (
                    <Icon name="Check" size={14} aria-hidden="true" />
                  ) : null}
                </CommandItem>
              ) : null}
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  keywords={[
                    option.label,
                    option.description ?? "",
                    ...(option.keywords ?? []),
                  ]}
                  onSelect={() => choose(option.value)}
                  className="min-h-10 gap-3 py-2"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="break-words text-xs">{option.label}</span>
                    {option.description ? (
                      <span className="break-words text-xs text-foreground-muted">
                        {option.description}
                      </span>
                    ) : null}
                  </span>
                  {value === option.value ? (
                    <Icon name="Check" size={14} aria-hidden="true" />
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
