"use client";
import "../../styles/gantt.css";

import type { GanttStatic, Scale, Task } from "dhtmlx-gantt";
import { useEffect, useMemo, useRef } from "react";

import { cn } from "../../lib/utils";
import { formatViewerDateTime } from "../../lib/utils/date-time";
import { useViewerDateTimeContext } from "../../lib/utils/viewer-time-provider";
import type {
  GanttGranularity,
  GanttItem,
  GanttLane,
  GanttProps,
  GanttTone,
} from "./gantt-types";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_ROW_HEIGHT = 48;
const BAR_HEIGHT = 28;

type EventorchTask = Task & {
  readonly eoLabel: string;
  readonly eoLaneLabel: string;
  readonly eoDateRange: string;
  readonly eoTone: GanttTone;
  readonly eoState: "default" | "selected" | "dimmed";
  readonly eoCritical: boolean;
  readonly eoFloatDays: number | undefined;
  readonly eoProvisional: boolean;
};

/** Critical-path / float emphasis class for a bar, or '' when there is nothing to flag. */
function floatClass(task: EventorchTask): string {
  if (task.eoFloatDays === undefined) return "";
  if (task.eoFloatDays < 0) return " eo-dhtmlx-task-overconstrained";
  if (task.eoCritical) return " eo-dhtmlx-task-critical";
  return "";
}

/** Human-readable float summary for the tooltip, or '' when there is nothing to add. */
function floatTooltip(task: EventorchTask): string {
  if (task.eoFloatDays === undefined) return "";
  if (task.eoFloatDays < 0)
    return `Over-constrained by ${Math.abs(task.eoFloatDays)}d`;
  if (task.eoCritical) return "On the critical path";
  return `Float: ${task.eoFloatDays}d`;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function normaliseEndDate(start: Date, end: Date): Date {
  return end.getTime() > start.getTime() ? end : addDays(start, 1);
}

function formatShortDate(
  date: Date,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string {
  return (
    formatViewerDateTime(
      date,
      {
        month: "short",
        day: "numeric",
      },
      viewerTime,
    ) ?? "—"
  );
}

function durationDays(start: Date, end: Date): number {
  return Math.max(
    1,
    Math.ceil(
      (normaliseEndDate(start, end).getTime() - start.getTime()) / DAY_MS,
    ),
  );
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sortedItems(
  lanes: readonly GanttLane[],
  items: readonly GanttItem[],
): GanttItem[] {
  const laneIndex = new Map(lanes.map((lane, index) => [lane.id, index]));
  return [...items].sort((a, b) => {
    const laneA = laneIndex.get(a.laneId) ?? lanes.length;
    const laneB = laneIndex.get(b.laneId) ?? lanes.length;
    if (laneA !== laneB) return laneA - laneB;
    if ((a.row ?? 0) !== (b.row ?? 0)) return (a.row ?? 0) - (b.row ?? 0);
    return a.start.getTime() - b.start.getTime();
  });
}

function dateRangeLabel(
  item: GanttItem,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string {
  // Placeholder bars must not print invented dates as if they were agreed.
  if (item.provisional) return "Not scheduled";
  return `${formatShortDate(item.start, viewerTime)}-${formatShortDate(item.end, viewerTime)} · ${durationDays(item.start, item.end)}d`;
}

function taskState(
  selectedItemId: string | null,
  itemId: string,
): EventorchTask["eoState"] {
  if (selectedItemId === null) return "default";
  return selectedItemId === itemId ? "selected" : "dimmed";
}

function gridCellTemplate(task: EventorchTask): string {
  const sub = task.eoLaneLabel
    ? `<span class="eo-dhtmlx-grid-sub">${escapeHtml(task.eoLaneLabel)}</span>`
    : "";
  return (
    `<div class="eo-dhtmlx-grid-cell eo-dhtmlx-grid-cell-${task.eoState}">` +
    `<span class="eo-dhtmlx-grid-dot eo-dhtmlx-grid-dot-${task.eoTone}"></span>` +
    `<span class="eo-dhtmlx-grid-stack">` +
    `<span class="eo-dhtmlx-grid-title">${escapeHtml(task.eoLabel)}</span>` +
    sub +
    `</span>` +
    `</div>`
  );
}

function scalesFor(
  granularity: GanttGranularity,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): [Scale, Scale] {
  if (granularity === "month") {
    return [
      { unit: "year", step: 1, format: "%Y" },
      { unit: "month", step: 1, format: "%M" },
    ];
  }

  if (granularity === "week") {
    return [
      { unit: "month", step: 1, format: "%F %Y" },
      {
        unit: "week",
        step: 1,
        format: (date: Date) =>
          `${formatShortDate(date, viewerTime)}-${formatShortDate(addDays(date, 6), viewerTime)}`,
      },
    ];
  }

  return [
    { unit: "month", step: 1, format: "%F %Y" },
    {
      unit: "day",
      step: 1,
      format: (date: Date) => String(date.getDate()).padStart(2, "0"),
    },
  ];
}

function configureGantt(
  gantt: GanttStatic,
  range: GanttProps["range"],
  granularity: GanttGranularity,
  rowHeight: number,
  laneColumnLabel: string,
  gridWidth: number,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
) {
  gantt.plugins({ marker: true, tooltip: true });
  gantt.config.readonly = true;
  gantt.config.show_grid = true;
  gantt.config.columns = [
    {
      name: "text",
      label: laneColumnLabel,
      width: "*",
      tree: false,
      template: (task: Task) => gridCellTemplate(task as EventorchTask),
    },
  ];
  gantt.config.grid_width = gridWidth;
  gantt.config.show_links = false;
  gantt.config.show_progress = true;
  gantt.config.open_tree_initially = true;
  gantt.config.drag_move = false;
  gantt.config.drag_resize = false;
  gantt.config.drag_progress = false;
  gantt.config.drag_links = false;
  gantt.config.details_on_dblclick = false;
  gantt.config.details_on_create = false;
  gantt.config.row_height = rowHeight;
  gantt.config.bar_height = BAR_HEIGHT;
  gantt.config.scale_height = 62;
  gantt.config.min_column_width =
    granularity === "day" ? 38 : granularity === "week" ? 92 : 118;
  gantt.config.start_date = range.start;
  gantt.config.end_date = addDays(range.end, 1);
  gantt.config.scales = scalesFor(granularity, viewerTime);

  gantt.templates.task_class = (_start, _end, task) => {
    const eventorchTask = task as EventorchTask;
    // A provisional bar is styled as an outline rather than a filled block, so
    // a placeholder position never reads as an agreed date.
    const provisional = eventorchTask.eoProvisional
      ? " eo-dhtmlx-task-provisional"
      : "";
    return `eo-dhtmlx-task eo-dhtmlx-task-${eventorchTask.eoTone} eo-dhtmlx-task-${eventorchTask.eoState}${floatClass(eventorchTask)}${provisional}`;
  };
  gantt.templates.grid_row_class = (_start, _end, task) => {
    const eventorchTask = task as EventorchTask;
    return `eo-dhtmlx-grid-row eo-dhtmlx-grid-row-${eventorchTask.eoState}`;
  };
  gantt.templates.task_text = (_start, _end, task) => {
    const eventorchTask = task as EventorchTask;
    return `<span class="eo-dhtmlx-task-title">${escapeHtml(eventorchTask.eoLabel)}</span><span class="eo-dhtmlx-task-range">${escapeHtml(eventorchTask.eoDateRange)}</span>`;
  };
  gantt.templates.rightside_text = () => "";
  gantt.templates.leftside_text = () => "";
  gantt.templates.tooltip_text = (_start, _end, task) => {
    const eventorchTask = task as EventorchTask;
    const floatLine = floatTooltip(eventorchTask);
    // Say it in words too — colour alone must not carry "this date is a guess".
    const provisionalLine = eventorchTask.eoProvisional
      ? "Not scheduled yet — placeholder position"
      : "";
    return (
      `<b>${escapeHtml(eventorchTask.eoLabel)}</b><br/>${escapeHtml(eventorchTask.eoDateRange)}` +
      (provisionalLine ? `<br/>${escapeHtml(provisionalLine)}` : "") +
      (floatLine ? `<br/>${escapeHtml(floatLine)}` : "")
    );
  };
}

export function Gantt({
  range,
  lanes,
  items,
  nowMarker,
  granularity = "day",
  selectedItemId = null,
  onItemClick,
  emptyState,
  rowHeight = DEFAULT_ROW_HEIGHT,
  laneColumnLabel = "Workstream",
  laneWidth = 260,
  className,
}: GanttProps) {
  const viewerTime = useViewerDateTimeContext();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const ganttRef = useRef<GanttStatic | null>(null);
  const orderedItems = useMemo(() => sortedItems(lanes, items), [lanes, items]);
  const itemById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  const laneLabelById = useMemo(
    () => new Map(lanes.map((lane) => [lane.id, lane.label])),
    [lanes],
  );

  const tasks = useMemo(
    () =>
      orderedItems.map(
        (item): EventorchTask => ({
          id: item.id,
          text: item.label,
          start_date: item.start,
          end_date: normaliseEndDate(item.start, item.end),
          progress: (item.progress ?? 0) / 100,
          readonly: true,
          eoLabel: item.label,
          eoLaneLabel: laneLabelById.get(item.laneId) ?? "",
          eoDateRange: dateRangeLabel(item, viewerTime),
          eoTone: item.tone ?? "neutral",
          eoState: taskState(selectedItemId, item.id),
          eoCritical: item.critical ?? false,
          eoFloatDays: item.floatDays,
          eoProvisional: item.provisional ?? false,
        }),
      ),
    [orderedItems, selectedItemId, laneLabelById, viewerTime],
  );

  useEffect(() => {
    const element = containerRef.current;
    if (!element || tasks.length === 0) return;

    let cancelled = false;

    async function render() {
      const { gantt } = await import("dhtmlx-gantt");
      if (cancelled || !element) return;

      element.replaceChildren();
      ganttRef.current = gantt;

      configureGantt(
        gantt,
        range,
        granularity,
        rowHeight,
        laneColumnLabel,
        laneWidth,
        viewerTime,
      );
      const clickEventId = gantt.attachEvent("onTaskClick", (id: string) => {
        const item = itemById.get(String(id));
        if (item) onItemClick?.(item);
        return true;
      });

      gantt.init(element);
      gantt.parse({ data: tasks, links: [] });

      if (nowMarker) {
        gantt.addMarker({
          start_date: nowMarker,
          css: "eo-dhtmlx-now-marker",
          text: "Today",
          title: "Today",
        });
      }

      return () => {
        gantt.detachEvent(clickEventId);
      };
    }

    let detach: (() => void) | undefined;
    void render().then((cleanup) => {
      detach = cleanup;
    });

    return () => {
      cancelled = true;
      detach?.();
      ganttRef.current = null;
      element.replaceChildren();
    };
  }, [
    granularity,
    itemById,
    laneColumnLabel,
    laneWidth,
    nowMarker,
    onItemClick,
    range,
    rowHeight,
    tasks,
    viewerTime,
  ]);

  if (lanes.length === 0 || items.length === 0) {
    return (
      <div className="p-4 rounded-lg bg-surface border border-border">
        {emptyState ?? (
          <p className="text-foreground-muted text-xs leading-normal m-0">
            No schedule data to display.
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "eo-dhtmlx-gantt bg-surface border border-border rounded-lg",
        className,
      )}
    >
      <div ref={containerRef} className="eo-dhtmlx-gantt__canvas" />
    </div>
  );
}
