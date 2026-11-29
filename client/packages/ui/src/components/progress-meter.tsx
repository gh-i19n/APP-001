import { cn } from "../lib/utils";
import { Progress } from "../primitives/progress";

export interface ProgressMeterProps {
  readonly label: string;
  readonly value: number;
  readonly valueLabel?: string;
  readonly className?: string;
  readonly labelClassName?: string;
  readonly trackClassName?: string;
  readonly indicatorClassName?: string;
  readonly valuePosition?: "above" | "below";
  readonly showLabel?: boolean;
}

/** Accessible progress summary with a consistent label, value, and meter. */
export function ProgressMeter({
  label,
  value,
  valueLabel,
  className,
  labelClassName,
  trackClassName,
  indicatorClassName,
  valuePosition = "above",
  showLabel = true,
}: ProgressMeterProps) {
  const valueSummary = valueLabel ? (
    <span className="font-mono text-xs tabular-nums text-foreground-muted">
      {valueLabel}
    </span>
  ) : null;

  return (
    <div className={cn("space-y-2", className)}>
      {showLabel && valuePosition === "above" ? (
        <div className="flex items-baseline justify-between gap-4">
          <span
            className={cn(
              "text-sm font-medium text-foreground",
              labelClassName,
            )}
          >
            {label}
          </span>
          {valueSummary}
        </div>
      ) : null}
      <Progress
        aria-label={label}
        className={cn("h-1.5 bg-border", trackClassName)}
        indicatorClassName={indicatorClassName}
        value={value}
      />
      {showLabel && valuePosition === "below" ? (
        <div className="flex items-baseline justify-between gap-4">
          <span className={cn("text-xs text-foreground-muted", labelClassName)}>
            {label}
          </span>
          {valueSummary}
        </div>
      ) : null}
    </div>
  );
}
