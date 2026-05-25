"use client";

import { Badge } from "@eventorch/ui/components/badge";

interface ServiceSignalListProperties {
  readonly title: string;
  readonly items: readonly string[];
  readonly emptyLabel: string;
}

export function ServiceSignalList({
  title,
  items,
  emptyLabel,
}: ServiceSignalListProperties) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-muted-foreground">
        {title}
      </p>
      {items.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {items.map((item) => (
            <Badge key={item} variant="outline">
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{emptyLabel}</p>
      )}
    </div>
  );
}
