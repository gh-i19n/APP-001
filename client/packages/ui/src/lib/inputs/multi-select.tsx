'use client';

import { cn } from '../utils';
import { Label } from '@eventorch/ui/components/label';
import { Badge } from '@eventorch/ui/components/badge';
import { Checkbox } from '@eventorch/ui/components/checkbox';
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select';
import { Controller, useFormContext } from 'react-hook-form';

interface MultiSelectOption {
  value: string;
  label: string;
  thumbnail?: string;
}

interface MultiSelectProps {
  name: string;
  label?: string;
  options: MultiSelectOption[];
  placeholder?: string;
  required?: boolean;
  hideRequiredIndicator?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
}

export function MultiSelect({
  label,
  name,
  options,
  placeholder = 'Select options',
  required = false,
  hideRequiredIndicator = false,
  disabled = false,
  readOnly = false,
  className,
}: MultiSelectProps) {
  const {
    control,
    formState: { errors },
  } = useFormContext();
  const error = errors[name];

  return (
    <div className="space-y-2">
      {label && (
        <Label className="text-sm font-medium">
          {label}
          {required && !hideRequiredIndicator && (
            <span className="text-destructive ml-0.5">*</span>
          )}
        </Label>
      )}

      <Controller
        name={name}
        control={control}
        render={({ field }) => {
          const selected: string[] = field.value ?? [];
          const triggerText =
            selected.length > 0 ? `${selected.length} selected` : placeholder;

          const toggle = (value: string) => {
            if (disabled || readOnly) return;
            const next = selected.includes(value)
              ? selected.filter((v) => v !== value)
              : [...selected, value];
            field.onChange(next);
          };

          return (
            <>
              <Select>
                <SelectTrigger
                  className={cn('bg-card', error && 'border-destructive', className)}
                  disabled={disabled || readOnly}
                >
                  <SelectValue placeholder={triggerText} />
                </SelectTrigger>
                <SelectContent>
                  {options.map((option) => {
                    const checked = selected.includes(option.value);
                    return (
                      <div
                        key={option.value}
                        role="option"
                        aria-selected={checked}
                        className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 hover:bg-muted rounded-sm"
                        onClick={() => toggle(option.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggle(option.value);
                          }
                        }}
                      >
                        <span className="flex items-center gap-2 text-sm">
                          {option.thumbnail && (
                            <img
                              src={option.thumbnail}
                              alt=""
                              className="size-5 rounded-full object-cover shrink-0"
                            />
                          )}
                          {option.label}
                        </span>
                        <Checkbox
                          checked={checked}
                          disabled={disabled || readOnly}
                          className="pointer-events-none"
                        />
                      </div>
                    );
                  })}
                </SelectContent>
              </Select>

              {selected.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {selected.map((value) => {
                    const opt = options.find((o) => o.value === value);
                    if (!opt) return null;
                    return (
                      <Badge key={value} variant="secondary" className="text-xs">
                        {opt.label}
                      </Badge>
                    );
                  })}
                </div>
              )}
            </>
          );
        }}
      />

      {error && (
        <p className="text-destructive text-sm">{error.message?.toString()}</p>
      )}
    </div>
  );
}

export type { MultiSelectProps, MultiSelectOption };
