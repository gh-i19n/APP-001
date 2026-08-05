"use client";

import * as React from "react";

import { Icon } from "../lib/icons/icon";
import { cn } from "../lib/utils";

export interface SuggestionBadgeItem {
  readonly id?: string;
  readonly text: string;
  readonly meta?: string;
}

interface SuggestionBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly suggestions: readonly SuggestionBadgeItem[];
  readonly label?: string;
  readonly intervalMs?: number;
}

export function SuggestionBadge({
  suggestions,
  label = "Suggestion",
  intervalMs = 7000,
  className,
  ...props
}: SuggestionBadgeProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [visible, setVisible] = React.useState(true);
  const fadeTimeout = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (fadeTimeout.current !== null) {
      window.clearTimeout(fadeTimeout.current);
      fadeTimeout.current = null;
    }
    setActiveIndex(0);
    setVisible(true);
  }, [suggestions]);

  React.useEffect(() => {
    if (suggestions.length <= 1) return;

    const interval = window.setInterval(() => {
      if (fadeTimeout.current !== null) {
        window.clearTimeout(fadeTimeout.current);
      }
      setVisible(false);
      fadeTimeout.current = window.setTimeout(() => {
        setActiveIndex((current) => (current + 1) % suggestions.length);
        setVisible(true);
        fadeTimeout.current = null;
      }, 220);
    }, intervalMs);

    return () => {
      window.clearInterval(interval);
      if (fadeTimeout.current !== null) {
        window.clearTimeout(fadeTimeout.current);
        fadeTimeout.current = null;
      }
    };
  }, [intervalMs, suggestions.length]);

  if (suggestions.length === 0) return null;

  const activeSuggestion = suggestions[activeIndex] ?? suggestions[0];

  return (
    <div
      aria-live="polite"
      className={cn(
        "inline-flex max-w-full items-start gap-3 rounded-lg border border-border bg-surface px-3.5 py-3 text-foreground",
        className,
      )}
      {...props}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-border bg-primary-subtle text-primary">
        <Icon name="LucideSparkles" size={15} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium text-foreground-muted">
          {label}
        </span>
        <span
          className={cn(
            "mt-1 block text-xs font-medium leading-snug text-foreground transition-opacity duration-200",
            visible ? "opacity-100" : "opacity-0",
          )}
          key={activeSuggestion.id ?? activeSuggestion.text}
        >
          {activeSuggestion.text}
        </span>
        {activeSuggestion.meta ? (
          <span
            className={cn(
              "mt-1 block truncate text-xs text-foreground-muted transition-opacity duration-200",
              visible ? "opacity-100" : "opacity-0",
            )}
          >
            {activeSuggestion.meta}
          </span>
        ) : null}
      </span>
    </div>
  );
}
