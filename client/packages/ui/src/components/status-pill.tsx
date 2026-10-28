import type { ReactNode } from "react";
import type * as React from "react";
import {
  ErrorIcon,
  InformationIcon,
  SuccessIcon,
  WarningIcon,
} from "@eventorch/icons";
import { cn } from "../lib/utils";
import { Badge } from "../primitives/badge";

type StatusPillTone = "neutral" | "success" | "warning" | "danger" | "info";
type StatusPillVariant =
  | "primary"
  | "default"
  | "secondary"
  | "outline"
  | "destructive"
  | "success"
  | "successOutline"
  | "warning"
  | "warningOutline"
  | "danger"
  | "dangerOutline"
  | "info";
const tones: Record<StatusPillTone, string> = {
  neutral: "border-border bg-surface-subtle text-foreground-muted",
  success: "border-success/30 bg-success-subtle text-success",
  warning: "border-warning/30 bg-warning-subtle text-warning",
  danger: "border-danger/30 bg-danger-subtle text-danger",
  info: "border-info-blue/30 bg-info-blue-subtle text-info-blue",
};

const variantTones: Record<StatusPillVariant, StatusPillTone> = {
  primary: "info",
  default: "neutral",
  secondary: "neutral",
  outline: "neutral",
  destructive: "danger",
  success: "success",
  successOutline: "success",
  warning: "warning",
  warningOutline: "warning",
  danger: "danger",
  dangerOutline: "danger",
  info: "info",
};
const toneIcons = {
  neutral: <InformationIcon aria-hidden="true" size={13} />,
  success: <SuccessIcon aria-hidden="true" size={13} />,
  warning: <WarningIcon aria-hidden="true" size={13} />,
  danger: <ErrorIcon aria-hidden="true" size={13} />,
  info: <InformationIcon aria-hidden="true" size={13} />,
} satisfies Record<StatusPillTone, ReactNode>;

/** A text-and-icon status label so workflow state never depends on color alone. */
export function StatusPill({
  tone,
  variant = "outline",
  icon,
  showIcon = true,
  children,
  className,
  "aria-label": ariaLabel,
  ...properties
}: Omit<React.ComponentProps<typeof Badge>, "variant" | "children"> & {
  readonly tone?: StatusPillTone;
  readonly variant?: StatusPillVariant;
  readonly icon?: ReactNode;
  readonly showIcon?: boolean;
  readonly children: ReactNode;
}) {
  const resolvedTone = tone ?? variantTones[variant];
  return (
    <Badge
      aria-label={
        ariaLabel ?? (typeof children === "string" ? children : undefined)
      }
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        tones[resolvedTone],
        className,
      )}
      variant="outline"
      {...properties}
    >
      {showIcon ? (icon ?? toneIcons[resolvedTone]) : null}
      <span>{children}</span>
    </Badge>
  );
}

export type { StatusPillTone, StatusPillVariant };
