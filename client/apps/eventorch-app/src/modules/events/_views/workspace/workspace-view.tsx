"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import {
  useTools,
  useActivateTool,
  useDeactivateTool,
} from "../../hooks/use-tools";
import { groupToolsByCapability, CAPABILITY_LABELS } from "../../types/tools";
import { getToolPath } from "../../lib/tool-routes";
import { toCapabilitySlug } from "@/lib/capability-slug";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ToolCard } from "./tool-card";

export function WorkspaceView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  const { data: tools, isLoading } = useTools(eventId);
  const activate = useActivateTool(eventId);
  const deactivate = useDeactivateTool(eventId);

  const groups = tools ? groupToolsByCapability(tools) : [];
  const isPending = activate.isPending || deactivate.isPending;

  function handleToggle(toolId: string, nextActive: boolean) {
    if (nextActive) {
      activate.mutate(toolId);
    } else {
      deactivate.mutate(toolId);
    }
  }

  return (
    <DesignShell active="workspace" useRail={false}>
      <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14">
        <div className="mb-6">
          <h1 className="font-serif text-xl font-semibold text-ink">
            Workspace
          </h1>
          <p className="mt-1 text-sm text-ink-4">
            Activate the tools your team needs for this event. Each tool unlocks
            a dedicated workspace.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-8">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="h-4 w-40" />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                </div>
              </div>
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-lg border border-rule bg-eo-card p-6 text-center">
            <p className="text-sm text-ink-4">
              No tools available for this event.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map((group) => (
              <div key={group.capability}>
                <Link
                  href={
                    eventId
                      ? `/events/${eventId}/workspace/${toCapabilitySlug(group.capability)}`
                      : "#"
                  }
                  className="mb-3 flex w-fit items-center gap-1 text-xs font-semibold uppercase tracking-widest text-ink-5 transition-colors hover:text-ink"
                >
                  {CAPABILITY_LABELS[group.capability]}
                  <span className="font-normal normal-case tracking-normal">
                    ›
                  </span>
                </Link>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.tools.map((tool) => (
                    <ToolCard
                      key={tool.toolId}
                      tool={tool}
                      onToggle={(active) => handleToggle(tool.toolId, active)}
                      isPending={isPending}
                      href={eventId ? getToolPath(tool.toolId, eventId) : null}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </DesignShell>
  );
}
