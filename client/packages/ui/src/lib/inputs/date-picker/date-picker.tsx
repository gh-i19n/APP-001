'use client';

import { format, parseISO, isValid } from 'date-fns';
import { Calendar } from '../../../components/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../../components/popover';
import { Icon } from '../../icons/icon';
import { cn } from '../../utils';
import type { AnyIconName } from '../../icons/types';

export interface DatePickerProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

const CALENDAR_ICON: AnyIconName = 'Calendar';
const DISPLAY_FORMAT = 'MMM d, yyyy';
const VALUE_FORMAT = 'yyyy-MM-dd';

function toDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

function toString(date: Date | undefined): string {
  if (!date) return '';
  return format(date, VALUE_FORMAT);
}

/** Renders a token-backed date field with the same surface states as other inputs. */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Pick a date',
  disabled = false,
  className,
}: DatePickerProps) {
  const selected = toDate(value);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          data-empty={!selected ? 'true' : 'false'}
          disabled={disabled}
          type="button"
          className={cn(
            'flex h-9 w-full items-center gap-2 rounded-lg border border-rule-2 bg-paper-2/40',
            'px-3.5 py-1.5 text-sm transition-colors outline-none',
            'hover:border-accent/50 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/15',
            'disabled:cursor-not-allowed disabled:bg-paper-2 disabled:opacity-60',
            'data-[empty=true]:text-ink-5',
            className,
          )}
        >
          <Icon name={CALENDAR_ICON} size={16} className="shrink-0 text-muted-foreground" />
          <span className="truncate">
            {selected ? format(selected, DISPLAY_FORMAT) : placeholder}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0" sideOffset={4}>
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => onChange(toString(date))}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
