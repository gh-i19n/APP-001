"use client";

import { useEventList } from "@/features/event-workspace/hooks/use-planner-event";
import { getEventLifecyclePath } from "@/features/event-workspace/utilities/event-routing";
import { Icon } from "@eventorch/icons";
import {
  GlobalSearchInput,
  type SearchResult,
} from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface EventGlobalSearchProperties {
  readonly className?: string;
}

/** Searches events the signed-in planner is allowed to see. */
export function EventGlobalSearch({ className }: EventGlobalSearchProperties) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim();
  const events = useEventList(
    { search: normalizedQuery, page: 0, size: 8 },
    Boolean(normalizedQuery),
  );
  const results: SearchResult[] = (events.data?.content ?? []).map((event) => ({
    id: event.id,
    title: event.name ?? "Untitled event",
    description: event.eventCode ?? undefined,
    category: "Event",
    icon: <Icon name="Calendar" size={16} />,
  }));

  return (
    <GlobalSearchInput
      ariaLabel="Search events"
      className={cn("w-full max-w-xl", className)}
      emptyMessage="Try searching with another event name."
      isLoading={events.isFetching}
      onResultSelect={(result) => {
        const event = events.data?.content.find(
          (candidate) => candidate.id === result.id,
        );
        if (!event) return;

        router.push(getEventLifecyclePath(event.id, event.status, event.slug));
      }}
      onSearch={setQuery}
      placeholder="Search events by name"
      results={results}
    />
  );
}
