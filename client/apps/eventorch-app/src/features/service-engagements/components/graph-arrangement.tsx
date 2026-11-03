"use client";

import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import {
  SegmentedControl,
  SegmentedControlOption,
} from "@eventorch/ui/components/workflow-controls";

const solidActiveClassName =
  "data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background data-[state=on]:hover:bg-foreground";

/** How service nodes are grouped and emphasised on the planning graph canvas. */
export type GraphArrangement = "capability" | "timeline" | "critical-path";

export const GRAPH_ARRANGEMENTS: readonly {
  readonly value: GraphArrangement;
  readonly label: string;
  readonly icon: AnyIconName;
}[] = [
  { value: "capability", label: "Capability", icon: "Element3" },
  { value: "timeline", label: "Timeline", icon: "Calendar" },
  { value: "critical-path", label: "Dependency path", icon: "TrendUp" },
];

export function ArrangementToggle({
  activeStyle = "solid",
  className,
  onChange,
  value,
}: {
  readonly activeStyle?: "default" | "solid";
  readonly className?: string;
  readonly onChange: (value: GraphArrangement) => void;
  readonly value: GraphArrangement;
}) {
  return (
    <SegmentedControl
      aria-label="Arrange graph"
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
        <SegmentedControlOption
          aria-label={`Arrange by ${arrangement.label}`}
          className={cn(
            "px-3",
            activeStyle === "solid" && solidActiveClassName,
          )}
          key={arrangement.value}
          value={arrangement.value}
        >
          <Icon name={arrangement.icon} size={13} />
          <span className="text-xs">{arrangement.label}</span>
        </SegmentedControlOption>
      ))}
    </SegmentedControl>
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
  {
    value: "LR",
    label: "Rows",
    ariaLabel: "Lanes stacked in rows (horizontal flow)",
  },
  {
    value: "TB",
    label: "Columns",
    ariaLabel: "Lanes side by side in columns (vertical flow)",
  },
];

export function OrientationToggle({
  activeStyle = "solid",
  className,
  onChange,
  value,
}: {
  readonly activeStyle?: "default" | "solid";
  readonly className?: string;
  readonly onChange: (value: GraphOrientation) => void;
  readonly value: GraphOrientation;
}) {
  return (
    <SegmentedControl
      aria-label="Set graph flow direction"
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
        <SegmentedControlOption
          aria-label={orientation.ariaLabel}
          className={cn(
            "px-3",
            activeStyle === "solid" && solidActiveClassName,
          )}
          key={orientation.value}
          value={orientation.value}
        >
          <span className="text-xs">{orientation.label}</span>
        </SegmentedControlOption>
      ))}
    </SegmentedControl>
  );
}

/** Optional relationship layers drawn on top of the service layout. */
export type GraphOverlay = "risks" | "blockers";

const GRAPH_OVERLAYS: readonly {
  readonly value: GraphOverlay;
  readonly label: string;
  readonly ariaLabel: string;
  readonly icon: AnyIconName;
}[] = [
  {
    value: "risks",
    label: "Risks",
    ariaLabel: "Toggle risks overlay",
    icon: "Danger",
  },
  {
    value: "blockers",
    label: "Required handoffs",
    ariaLabel: "Highlight reviewed handoff prerequisites",
    icon: "Diagram",
  },
];

export function OverlayToggle({
  activeStyle = "solid",
  className,
  onChange,
  value,
}: {
  readonly activeStyle?: "default" | "solid";
  readonly className?: string;
  readonly onChange: (value: GraphOverlay[]) => void;
  readonly value: readonly GraphOverlay[];
}) {
  return (
    <SegmentedControl
      aria-label="Highlight graph information"
      className={className}
      onValueChange={(next) => onChange(next as GraphOverlay[])}
      size="sm"
      type="multiple"
      value={[...value]}
      variant="outline"
    >
      {GRAPH_OVERLAYS.map((overlay) => (
        <SegmentedControlOption
          aria-label={overlay.ariaLabel}
          className={cn(
            "px-3",
            activeStyle === "solid" && solidActiveClassName,
          )}
          key={overlay.value}
          value={overlay.value}
        >
          <Icon name={overlay.icon} size={13} />
          <span className="text-xs">{overlay.label}</span>
        </SegmentedControlOption>
      ))}
    </SegmentedControl>
  );
}
