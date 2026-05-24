import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import type { ReactNode } from "react";

interface FeatureCardProperties {
  readonly accent?: string;
  readonly children?: ReactNode;
  readonly description: string;
  readonly icon: AnyIconName;
  readonly iconBg?: string;
  readonly title: string;
}

export function FeatureCard({
  accent,
  children,
  description,
  icon,
  iconBg = "bg-primary/10",
  title,
}: FeatureCardProperties) {
  return (
    <Card
      className="relative overflow-hidden rounded-xl border p-0 transition-shadow hover:shadow-md"
      data-accent={accent}
    >
      {accent ? (
        <div
          aria-hidden
          className="absolute left-0 top-0 h-1 w-full"
          style={{ backgroundColor: accent }}
        />
      ) : null}
      <CardContent className="px-5 py-5">
        <span
          className={`inline-flex size-10 items-center justify-center rounded-lg ${iconBg}`}
        >
          <Icon className="text-primary" name={icon} size={20} />
        </span>
        <h3 className="mt-4 text-sm font-semibold text-foreground">
          {title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
        {children ? (
          <div className="mt-3">{children}</div>
        ) : null}
      </CardContent>
    </Card>
  );
}

interface StatCardProperties {
  readonly icon: AnyIconName;
  readonly label: string;
  readonly tone?: "default" | "info" | "success" | "warning";
  readonly value: ReactNode;
}

const statToneClasses: Record<
  NonNullable<StatCardProperties["tone"]>,
  { bg: string; text: string; icon: string }
> = {
  default: {
    bg: "bg-primary/10",
    text: "text-foreground",
    icon: "text-primary",
  },
  info: {
    bg: "bg-info/10",
    text: "text-foreground",
    icon: "text-info",
  },
  success: {
    bg: "bg-success/10",
    text: "text-foreground",
    icon: "text-success",
  },
  warning: {
    bg: "bg-warning/10",
    text: "text-foreground",
    icon: "text-warning",
  },
};

export function StatCard({
  icon,
  label,
  tone = "default",
  value,
}: StatCardProperties) {
  const tc = statToneClasses[tone];

  return (
    <Card className="rounded-xl border p-0">
      <CardContent className="flex items-start gap-4 px-5 py-4">
        <span
          className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${tc.bg}`}
        >
          <Icon className={tc.icon} name={icon} size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-xl font-bold leading-tight ${tc.text}`}>
            {value}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}
