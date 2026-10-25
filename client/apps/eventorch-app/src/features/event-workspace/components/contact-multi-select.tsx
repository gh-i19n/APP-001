"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { Checkbox } from "@eventorch/ui/primitives/checkbox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@eventorch/ui/primitives/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@eventorch/ui/primitives/popover";
import { useState } from "react";

interface ContactMultiSelectItem {
  readonly id: string;
  readonly name: string;
}

interface ContactMultiSelectProperties {
  readonly items: readonly ContactMultiSelectItem[];
  readonly selectedIds: readonly string[];
  readonly onChange: (ids: string[]) => void;
}

/**
 * A same-decision, multiple-recipient picker composed from the shared
 * Popover/Command/Checkbox primitives — used wherever an approval or review
 * can go to more than one person at once.
 */
export function ContactMultiSelect({
  items,
  selectedIds,
  onChange,
}: ContactMultiSelectProperties) {
  const [open, setOpen] = useState(false);
  const selected = items.filter((item) => selectedIds.includes(item.id));

  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((existing) => existing !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ActionButton
          className="h-8 justify-between text-xs font-normal"
          size="sm"
          type="button"
          variant="outline"
        >
          {selected.length === 0
            ? "Select recipients"
            : selected.map((item) => item.name).join(", ")}
          <Icon
            className="ml-1.5 shrink-0 text-foreground-muted"
            name="ArrowSwapVertical"
            size={13}
          />
        </ActionButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          <CommandList>
            <CommandEmpty>No client contacts found.</CommandEmpty>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.id}
                  onSelect={() => toggle(item.id)}
                  value={item.name}
                >
                  <Checkbox
                    checked={selectedIds.includes(item.id)}
                    className="mr-2"
                  />
                  {item.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
