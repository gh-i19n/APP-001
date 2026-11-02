"use client";

import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import type { FocusEventHandler, Ref } from "react";
import {
  calendarDateFromLocalDate,
  calendarDateToLocalDate,
  cn,
  formatPickerCalendarDate,
} from "../../../lib/utils";
import { useViewerDateTimeContext } from "../../../lib/utils/viewer-time-provider";
import { Calendar } from "../../../primitives/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../../primitives/popover";

export interface DatePickerProps {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  triggerRef?: Ref<HTMLButtonElement>;
  placeholder?: string;
  /** Prevents selecting dates before this ISO calendar date. */
  minDate?: string;
  /** Prevents selecting dates after this ISO calendar date. */
  maxDate?: string;
  /** Prevents selecting each inclusive ISO calendar-date range. */
  disabledDateRanges?: readonly { from: string; to: string }[];
  disabled?: boolean;
  required?: boolean;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  className?: string;
}

const CALENDAR_ICON: AnyIconName = "Calendar";
function toDate(value: string | undefined): Date | undefined {
  return calendarDateToLocalDate(value) ?? undefined;
}

function toString(date: Date | undefined): string {
  return calendarDateFromLocalDate(date) ?? "";
}

/** Renders a token-backed date field with the same surface states as other inputs. */
export function DatePicker({
  id,
  value,
  onChange,
  onBlur,
  triggerRef,
  placeholder = "Pick a date",
  minDate,
  maxDate,
  disabledDateRanges = [],
  disabled = false,
  required = false,
  ariaInvalid = false,
  ariaDescribedBy,
  className,
}: DatePickerProps) {
  const viewerTime = useViewerDateTimeContext();
  const selected = toDate(value);
  const minimumDate = toDate(minDate);
  const maximumDate = toDate(maxDate);
  const disabledDates: Array<
    { before: Date } | { after: Date } | { from: Date; to: Date }
  > = [
    ...(minimumDate ? [{ before: minimumDate }] : []),
    ...(maximumDate ? [{ after: maximumDate }] : []),
    ...disabledDateRanges.flatMap((range) => {
      const from = toDate(range.from);
      const to = toDate(range.to);
      return from && to ? [{ from, to }] : [];
    }),
  ];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          id={id}
          ref={triggerRef}
          onBlur={onBlur}
          aria-required={required}
          aria-invalid={ariaInvalid || undefined}
          aria-describedby={ariaDescribedBy}
          data-empty={!selected ? "true" : "false"}
          disabled={disabled}
          type="button"
          className={cn(
            "flex h-10 w-full items-center gap-2 rounded-lg border border-border-strong bg-surface-subtle/40",
            "px-3.5 py-1.5 text-sm transition-colors outline-none",
            "hover:border-primary/50 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15",
            "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
            "data-[empty=true]:text-foreground-muted",
            className,
          )}
        >
          <Icon
            name={CALENDAR_ICON}
            size={16}
            className="shrink-0 text-foreground-muted"
          />
          <span className="truncate">
            {selected
              ? (formatPickerCalendarDate(selected, viewerTime) ?? placeholder)
              : placeholder}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0" sideOffset={4}>
        <Calendar
          mode="single"
          defaultMonth={selected}
          selected={selected}
          disabled={disabledDates.length > 0 ? disabledDates : undefined}
          onSelect={(date) => onChange(toString(date))}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
