"use client";

import { cn } from "../lib/utils";

export interface RoleOption {
  readonly value: string;
  readonly title: string;
  readonly description: string;
  readonly hint: string;
}

interface RoleSelectorProperties {
  readonly options: readonly RoleOption[];
  readonly value: string | null;
  readonly onChange: (value: string) => void;
  readonly className?: string;
}

export function RoleSelector({
  options,
  value,
  onChange,
  className,
}: RoleSelectorProperties) {
  return (
    <div className={cn("space-y-2", className)}>
      {options.map((option) => {
        const isSelected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "w-full text-left rounded-lg border px-4 py-3 transition-all duration-100",
              isSelected
                ? "border-ink bg-eo-card"
                : "border-rule bg-eo-card hover:border-ink/40",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-ink mb-0.5">
                  {option.title}
                </div>
                <div className="text-sm text-ink-3 leading-relaxed">
                  {option.description}
                </div>
              </div>
              <span
                className={cn(
                  "mt-0.5 size-4 shrink-0 rounded-full border-2 transition-colors",
                  isSelected ? "border-ink bg-ink" : "border-rule",
                )}
              />
            </div>
            {isSelected ? (
              <div className="mt-3 border-t border-rule pt-3 text-xs font-medium text-accent">
                {option.hint}
              </div>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
