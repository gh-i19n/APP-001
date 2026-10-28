"use client";

import { useId } from "react";
import { cn } from "../lib/utils";
import { DetailDisclosure } from "./detail-disclosure";
import { Input } from "../primitives/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../primitives/select";
import { ToggleGroup, ToggleGroupItem } from "../primitives/toggle-group";

interface CollectionOption {
  readonly value: string;
  readonly label: string;
  readonly count?: number;
}
interface CollectionFilter {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly options: readonly CollectionOption[];
  readonly onChange: (value: string) => void;
}
interface CollectionControlsProps {
  readonly label: string;
  readonly views: readonly CollectionOption[];
  readonly view: string;
  readonly onViewChange: (value: string) => void;
  readonly search: string;
  readonly onSearchChange: (value: string) => void;
  readonly searchPlaceholder?: string;
  readonly filters?: readonly CollectionFilter[];
  readonly className?: string;
}
/** A labelled, wrapping collection toolbar with views, search and independent filters. */
export function CollectionControls({
  label,
  views,
  view,
  onViewChange,
  search,
  onSearchChange,
  searchPlaceholder = "Search records",
  filters = [],
  className,
}: CollectionControlsProps) {
  const id = useId();
  return (
    <section
      aria-label={label}
      className={cn(
        "@container/collection flex min-w-0 flex-col gap-4",
        className,
      )}
    >
      <div
        className={cn(
          "flex min-w-0 flex-col gap-4 @2xl/collection:flex-row @2xl/collection:items-center @2xl/collection:justify-between",
        )}
      >
        <ToggleGroup
          aria-label={`${label} view`}
          className={cn(
            "grid w-full max-w-full grid-cols-2 gap-2 @xl/collection:flex @xl/collection:w-auto @xl/collection:justify-start",
          )}
          onValueChange={(value) => {
            if (value) onViewChange(value);
          }}
          size="sm"
          type="single"
          value={view}
          variant="default"
        >
          {views.map((item) => (
            <ToggleGroupItem
              className={cn("min-h-11 rounded-md")}
              key={item.value}
              value={item.value}
            >
              {item.label}
              {item.count !== undefined ? (
                <span className={cn("ml-1 text-foreground-muted")}>
                  {item.count}
                </span>
              ) : null}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className={cn("w-full @2xl/collection:max-w-72")}>
          <label className={cn("sr-only")} htmlFor={`${id}-search`}>
            {searchPlaceholder}
          </label>
          <Input
            className={cn("min-h-11")}
            id={`${id}-search`}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            type="search"
            value={search}
          />
        </div>
      </div>
      {filters.length > 0 ? (
        <DetailDisclosure
          accessibleLabel={`${label} filters`}
          defaultOpen={filters.some((filter) => filter.value !== "ALL")}
          label={
            filters.some((filter) => filter.value !== "ALL")
              ? `Filters (${filters.filter((filter) => filter.value !== "ALL").length} applied)`
              : "Filters"
          }
          summary={
            <span className={cn("text-xs text-foreground-muted")}>
              {filters
                .filter((filter) => filter.value !== "ALL")
                .map(
                  (filter) =>
                    `${filter.label}: ${filter.options.find((option) => option.value === filter.value)?.label ?? filter.value}`,
                )
                .join(" · ") ||
                `Filter by ${filters.map((filter) => filter.label.toLocaleLowerCase()).join(", ")}`}
            </span>
          }
        >
          <div
            className={cn(
              "grid min-w-0 gap-3 @xl/collection:grid-cols-2 @4xl/collection:grid-cols-4",
            )}
          >
            {filters.map((filter) => (
              <div
                className={cn("flex min-w-0 flex-col gap-1.5")}
                key={filter.key}
              >
                <label
                  className={cn("text-xs text-foreground-muted")}
                  htmlFor={`${id}-${filter.key}`}
                >
                  {filter.label}
                </label>
                <Select onValueChange={filter.onChange} value={filter.value}>
                  <SelectTrigger
                    className={cn("min-h-11 w-full min-w-0")}
                    id={`${id}-${filter.key}`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {filter.options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </DetailDisclosure>
      ) : null}
    </section>
  );
}
