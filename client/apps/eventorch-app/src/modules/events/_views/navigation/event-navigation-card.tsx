import Link from "next/link";
import { Button } from "@eventorch/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";

interface EventNavigationCardProps {
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly actionLabel: string;
  readonly icon: AnyIconName;
  readonly value?: string;
}

export function EventNavigationCard({
  title,
  description,
  href,
  actionLabel,
  icon,
  value,
}: EventNavigationCardProps) {
  return (
    <Card className="gap-4 border border-rule bg-eo-card py-5">
      <CardHeader className="px-5">
        <div className="flex items-start justify-between gap-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-tint text-accent">
            <Icon name={icon} size={16} />
          </span>
          {value ? (
            <span className="font-serif text-2xl font-semibold text-ink">
              {value}
            </span>
          ) : null}
        </div>
        <CardTitle className="font-serif text-lg text-ink">{title}</CardTitle>
        <CardDescription className="leading-relaxed text-ink-4">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-5">
        <Button asChild size="sm" variant="outline">
          <Link href={href}>
            {actionLabel}
            <Icon name="ArrowRight" size={13} />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
