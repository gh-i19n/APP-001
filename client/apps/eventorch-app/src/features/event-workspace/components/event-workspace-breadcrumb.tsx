"use client";

import type { EventorchSectionId } from "@/features/event-workspace/types/design-types";
import {
  buildEventBreadcrumbTrail,
  type EventBreadcrumbContext,
} from "@/features/event-workspace/utilities/event-navigation";
import { BreadcrumbTrail } from "@eventorch/ui/components/breadcrumbs";
import { usePathname } from "next/navigation";

interface EventWorkspaceBreadcrumbProperties {
  readonly active: EventorchSectionId;
  readonly eventId?: string;
  readonly eventName: string;
  readonly context?: EventBreadcrumbContext;
}

/** Renders the current event location using the shared breadcrumb trail. */
export function EventWorkspaceBreadcrumb({
  active,
  eventId,
  eventName,
  context,
}: EventWorkspaceBreadcrumbProperties) {
  const pathname = usePathname();

  return (
    <BreadcrumbTrail
      ariaLabel="Event navigation"
      className="hide-scrollbar min-w-0 max-w-full overflow-x-auto"
      items={buildEventBreadcrumbTrail(
        active,
        eventId,
        eventName,
        pathname,
        context,
      )}
      onBack
    />
  );
}
