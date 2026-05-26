'use client';

import * as React from 'react';

import { Icon } from '../lib/icons/icon';
import { cn } from '../lib/utils';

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
  label = 'Suggestion',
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
        'inline-flex max-w-full items-start gap-3 rounded-lg border border-rule bg-eo-card px-3.5 py-3 text-ink shadow-sh-2',
        className,
      )}
      {...props}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-rule bg-accent-tint text-accent-ink">
        <Icon name="LucideSparkles" size={15} />
      </span>
      <span className="min-w-0">
        <span className="block text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-5">
          {label}
        </span>
        <span
          className={cn(
            'mt-1 block text-[13px] font-medium leading-snug text-ink transition-opacity duration-200',
            visible ? 'opacity-100' : 'opacity-0',
          )}
          key={activeSuggestion.id ?? activeSuggestion.text}
        >
          {activeSuggestion.text}
        </span>
        {activeSuggestion.meta ? (
          <span
            className={cn(
              'mt-1 block truncate text-[11.5px] text-ink-4 transition-opacity duration-200',
              visible ? 'opacity-100' : 'opacity-0',
            )}
          >
            {activeSuggestion.meta}
          </span>
        ) : null}
      </span>
    </div>
  );
}
