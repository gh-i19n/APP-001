"use client";

import { Badge } from "@eventorch/ui/components/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import { cn } from "@eventorch/ui/lib/utils";

import type { PlanningServiceNode } from "../../types/corporate-planning";
import { PlanningServiceCard } from "./planning-service-card";

interface KanbanServiceColumnProperties {
  readonly eventId: string;
  readonly title: string;
  readonly description: string;
  readonly icon: AnyIconName;
  readonly accentClassName: string;
  readonly services: readonly PlanningServiceNode[];
}

export function KanbanServiceColumn({
  eventId,
  title,
  description,
  icon,
  accentClassName,
  services,
}: KanbanServiceColumnProperties) {
  return (
    <div className="flex min-w-72 flex-1 basis-0 h-fit flex-col rounded-xl border border-border bg-muted/20">
      <header
        className={cn(
          "flex items-start gap-3 rounded-t-xl border-b border-border bg-card/60 px-4 py-3",
          "border-t-2",
          accentClassName,
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
          <Icon name={icon} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {title}
          </p>
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {description}
          </p>
        </div>
        <Badge className="shrink-0" variant="outline">
          {services.length}
        </Badge>
      </header>

      <div className="flex flex-1 flex-col gap-3 p-3">
        {services.length === 0 ? (
          <Empty className="rounded-lg border border-dashed bg-transparent py-6">
            <EmptyHeader>
              <EmptyTitle className="text-sm">No services</EmptyTitle>
              <EmptyDescription className="text-xs">
                Nothing slotted to this stage yet.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          services.map((service) => (
            <PlanningServiceCard
              eventId={eventId}
              key={service.id}
              service={service}
            />
          ))
        )}
      </div>
    </div>
  );
}
