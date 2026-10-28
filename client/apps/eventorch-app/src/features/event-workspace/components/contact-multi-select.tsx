"use client";

import { SearchableMultiSelect } from "@eventorch/ui/components/searchable-multi-select";

interface ContactMultiSelectItem {
  readonly id: string;
  readonly name: string;
}

interface ContactMultiSelectProperties {
  readonly items: readonly ContactMultiSelectItem[];
  readonly selectedIds: readonly string[];
  readonly onChange: (ids: string[]) => void;
}

/** Feature adapter that supplies contact data to the shared multi-recipient picker. */
export function ContactMultiSelect({
  items,
  selectedIds,
  onChange,
}: ContactMultiSelectProperties) {
  return (
    <SearchableMultiSelect
      emptyMessage="No client contacts found."
      items={items.map((item) => ({ value: item.id, label: item.name }))}
      label="client contacts"
      onChange={onChange}
      placeholder="Select recipients"
      selectedValues={selectedIds}
    />
  );
}
