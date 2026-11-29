import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";

/**
 * Priority colour: the top two priorities read as accent, the rest stay muted
 * so a long list doesn't turn into a wall of coloured labels. Kept in one place
 * so the draft preview and the applied list rank objectives identically.
 */
const PRIORITY_TONE: Record<number, string> = {
  1: "text-primary",
  2: "text-primary",
  3: "text-foreground-muted",
  4: "text-foreground-muted",
  5: "text-foreground-muted",
};

interface ObjectiveRowProps {
  /** 1-based priority rank (P1 is highest). */
  readonly priority: number;
  /** The objective statement itself. */
  readonly text: string;
  /** Optional measure name, e.g. "Attendance rate". */
  readonly metric?: string | null;
  /** Optional target value, e.g. "95%". */
  readonly target?: string | null;
  /** Optional how-it's-measured note, e.g. "CRM export". */
  readonly measurementMethod?: string | null;
  readonly className?: string;
}

/**
 * One objective, rendered as a quiet full-width row rather than a boxed card.
 *
 * The objectives panel lives in a narrow, resizable right rail, so anything
 * that competes for horizontal space — a per-item border, or a priority badge
 * pinned to the right edge — squeezes the text into ragged four- and five-line
 * wraps. This row instead gives the whole column width to the objective: the
 * priority is a small leading eyebrow, the statement sits beneath it, and the
 * measure/target/method fold into one muted line. Stacked with `divide-y` (see
 * ObjectiveRowList) the rows read as a single calm list.
 *
 * This is the one shared shape for an objective, used both by the AI draft
 * preview and by the applied Objectives list, so the two never drift into
 * looking like different things.
 */
export function ObjectiveRow({
  priority,
  text,
  metric,
  target,
  measurementMethod,
  className,
}: ObjectiveRowProps) {
  // Collapse whichever measurement parts exist into one " · "-joined line, so a
  // metric-only or target-only objective still reads cleanly.
  const measurement = [metric, target, measurementMethod]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={cn("min-w-0 p-4 rounded-xl bg-surface-subtle", className)}>
      <StatusPill
        variant="info"
        className={cn("text-xs", PRIORITY_TONE[priority] ?? "")}
      >
        Priority {priority}
      </StatusPill>
      <p
        className={cn(
          "m-0 mt-1 font-medium text-sm  leading-relaxed text-foreground",
        )}
      >
        {text}
      </p>
      {measurement ? (
        <p
          className={cn(
            "m-0 mt-1.5 text-xs leading-relaxed text-foreground-muted/70",
          )}
        >
          {measurement}
        </p>
      ) : null}
    </div>
  );
}

interface ObjectiveRowListProps {
  readonly children: React.ReactNode;
  readonly className?: string;
}

/**
 * The shared container that stacks ObjectiveRows into one divided list — the
 * hairline `divide-y` between rows is what makes them read as a single quiet
 * list instead of separate cards. Both the draft preview and the applied list
 * wrap their rows in this so the rhythm is identical.
 */
export function ObjectiveRowList({
  children,
  className,
}: ObjectiveRowListProps) {
  return <div className={cn("grid gap-2", className)}>{children}</div>;
}
