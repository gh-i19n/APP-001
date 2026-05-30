"use client";

import { ToggleGroup, ToggleGroupItem } from "@eventorch/ui/components/toggle-group";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";

/** How service nodes are grouped and emphasised on the planning graph canvas. */
export type GraphArrangement = "workstream" | "timeline" | "critical-path";

export const GRAPH_ARRANGEMENTS: readonly {
  readonly value: GraphArrangement;
  readonly label: string;
  readonly icon: AnyIconName;
}[] = [
  { value: "workstream", label: "Workstream", icon: "LayoutDashboard" },
  { value: "timeline", label: "Timeline", icon: "Calendar" },
  { value: "critical-path", label: "Critical path", icon: "TrendingUp" },
];

export function ArrangementToggle({
  className,
  onChange,
  value,
}: {
  readonly className?: string;
  readonly onChange: (value: GraphArrangement) => void;
  readonly value: GraphArrangement;
}) {
  return (
    <ToggleGroup
      className={className}
      onValueChange={(next) => {
        if (next) onChange(next as GraphArrangement);
      }}
      size="sm"
      type="single"
      value={value}
      variant="outline"
    >
      {GRAPH_ARRANGEMENTS.map((arrangement) => (
        <ToggleGroupItem
          aria-label={`Arrange by ${arrangement.label}`}
          className="px-3"
          key={arrangement.value}
          value={arrangement.value}
        >
          <Icon name={arrangement.icon} size={13} />
          <span className="text-[12px]">{arrangement.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * Direction the dependency flow runs. "LR" stacks lanes top-to-bottom (taller
 * graph); "TB" places lanes side by side (wider graph) to suit wide screens.
 */
export type GraphOrientation = "LR" | "TB";

const GRAPH_ORIENTATIONS: readonly {
  readonly value: GraphOrientation;
  readonly label: string;
  readonly ariaLabel: string;
}[] = [
  { value: "LR", label: "Horizontal", ariaLabel: "Horizontal flow, lanes stacked in rows" },
  { value: "TB", label: "Vertical", ariaLabel: "Vertical flow, lanes side by side in columns" },
];

export function OrientationToggle({
  className,
  onChange,
  value,
}: {
  readonly className?: string;
  readonly onChange: (value: GraphOrientation) => void;
  readonly value: GraphOrientation;
}) {
  return (
    <ToggleGroup
      className={className}
      onValueChange={(next) => {
        if (next) onChange(next as GraphOrientation);
      }}
      size="sm"
      type="single"
      value={value}
      variant="outline"
    >
      {GRAPH_ORIENTATIONS.map((orientation) => (
        <ToggleGroupItem
          aria-label={orientation.ariaLabel}
          className="px-3"
          key={orientation.value}
          value={orientation.value}
        >
          <span className="text-[12px]">{orientation.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
