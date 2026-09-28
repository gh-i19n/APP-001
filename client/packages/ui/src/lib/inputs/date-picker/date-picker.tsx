"use client";

import { format, parseISO, isValid } from "date-fns";
import { Calendar } from "../../../components/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../../components/popover";
import { Icon } from "../../icons/icon";
import { cn } from "../../utils";
import type { AnyIconName } from "../../icons/types";
import type { FocusEventHandler, Ref } from "react";

export interface DatePickerProps {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  triggerRef?: Ref<HTMLButtonElement>;
  placeholder?: string;
  /** Prevents selecting dates before this ISO calendar date. */
  minDate?: string;
  /** Prevents selecting each inclusive ISO calendar-date range. */
  disabledDateRanges?: readonly { from: string; to: string }[];
  disabled?: boolean;
  required?: boolean;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  className?: string;
}

const CALENDAR_ICON: AnyIconName = "Calendar";
const DISPLAY_FORMAT = "MMM d, yyyy";
const VALUE_FORMAT = "yyyy-MM-dd";

function toDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

function toString(date: Date | undefined): string {
  if (!date) return "";
  return format(date, VALUE_FORMAT);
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
  disabledDateRanges = [],
  disabled = false,
  required = false,
  ariaInvalid = false,
  ariaDescribedBy,
  className,
}: DatePickerProps) {
  const selected = toDate(value);
  const minimumDate = toDate(minDate);
  const disabledDates: Array<{ before: Date } | { from: Date; to: Date }> = [
    ...(minimumDate ? [{ before: minimumDate }] : []),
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
            {selected ? format(selected, DISPLAY_FORMAT) : placeholder}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0" sideOffset={4}>
        <Calendar
          mode="single"
          selected={selected}
          disabled={disabledDates.length > 0 ? disabledDates : undefined}
          onSelect={(date) => onChange(toString(date))}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
