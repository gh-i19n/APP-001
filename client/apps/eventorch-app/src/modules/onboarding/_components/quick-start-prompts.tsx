"use client";

import { Button } from "@eventorch/ui/components/button";

interface QuickStartType {
  readonly label: string;
  readonly seed: string;
}

const QUICK_START_TYPES: QuickStartType[] = [
  { label: "Corporate event", seed: "Corporate event — " },
  { label: "Conference & summit", seed: "Conference — " },
  { label: "Wedding & social", seed: "Wedding — " },
  { label: "Festival & entertainment", seed: "Festival — " },
  { label: "Product launch", seed: "Product launch — " },
  { label: "Training & workshop", seed: "Training/workshop — " },
];

interface QuickStartPromptsProps {
  readonly onSelect: (seed: string) => void;
}

/**
 * Repurposes the event-type picker as prompt seeders: selecting a type
 * prefills the brief textarea instead of collecting an answer nobody reads.
 */
export function QuickStartPrompts({ onSelect }: QuickStartPromptsProps) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium uppercase tracking-widest text-ink-4">
        Quick start
      </p>
      <div className="flex flex-wrap gap-2">
        {QUICK_START_TYPES.map((type) => (
          <Button
            className="h-auto whitespace-normal py-2 text-left"
            key={type.label}
            onClick={() => onSelect(type.seed)}
            size="sm"
            type="button"
            variant="outline"
          >
            {type.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
