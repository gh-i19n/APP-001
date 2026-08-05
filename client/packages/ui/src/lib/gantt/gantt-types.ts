import type { ReactNode } from 'react';

export type GanttTone = 'ok' | 'warn' | 'risk' | 'info' | 'accent' | 'neutral';

export type GanttGranularity = 'day' | 'week' | 'month';

export interface GanttRange {
  readonly start: Date;
  readonly end: Date;
}

export interface GanttLane {
  readonly id: string;
  readonly label: string;
  /** Tailwind background class for the lane dot (e.g. "bg-success"). */
  readonly accent?: string;
  readonly meta?: ReactNode;
  readonly progress?: number;
}

export interface GanttItem {
  readonly id: string;
  readonly laneId: string;
  readonly start: Date;
  readonly end: Date;
  readonly label: string;
  readonly tone?: GanttTone;
  readonly progress?: number;
  readonly dependencyIds?: readonly string[];
  /** Vertical stacking row within the lane. 0 (default) or 1. */
  readonly row?: number;
  /** On the critical path (zero float). Rendered with an accent ring. */
  readonly critical?: boolean;
  /**
   * The bar is a placeholder, not an agreed date. Rendered outlined and hatched
   * so a viewer can never mistake a suggested position for a real commitment.
   */
  readonly provisional?: boolean;
  /** Total float in days; negative means over-constrained. Shown in the bar tooltip. */
  readonly floatDays?: number;
}

export interface GanttMilestone {
  readonly id: string;
  readonly date: Date;
  readonly label: string;
  readonly tone?: GanttTone;
}

export interface GanttProps {
  readonly range: GanttRange;
  readonly lanes: readonly GanttLane[];
  readonly items: readonly GanttItem[];
  readonly milestones?: readonly GanttMilestone[];
  readonly nowMarker?: Date;
  readonly granularity?: GanttGranularity;
  readonly selectedItemId?: string | null;
  readonly onItemClick?: (item: GanttItem) => void;
  readonly onLaneClick?: (lane: GanttLane) => void;
  /** API seam for future drag-to-reschedule. NOT implemented this pass. */
  readonly onItemMove?: (itemId: string, next: GanttRange) => void;
  readonly laneWidth?: number;
  /** Heading for the lane label column. Defaults to "Workstream". */
  readonly laneColumnLabel?: string;
  readonly rowHeight?: number;
  readonly emptyState?: ReactNode;
  readonly className?: string;
}
