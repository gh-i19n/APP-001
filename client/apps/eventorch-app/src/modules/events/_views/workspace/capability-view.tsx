"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Badge } from "@eventorch/ui/components/badge";
import { fromCapabilitySlug } from "@/lib/capability-slug";
import {
  useTools,
  useActivateTool,
  useDeactivateTool,
} from "../../hooks/use-tools";
import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import { CAPABILITY_LABELS } from "../../types/tools";
import { getToolPath } from "../../lib/tool-routes";
import type {
  EventCapability,
  PlanningWorkstreamNode,
  PlanningServiceNode,
  ServiceRequirementLifecycle,
} from "../../types/corporate-planning";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ToolCard } from "./tool-card";

const LIFECYCLE_LABEL: Partial<Record<ServiceRequirementLifecycle, string>> = {
  IDENTIFIED: "Identified",
  DRAFT: "Draft",
  DEFINED: "Defined",
  PENDING_INTERNAL_APPROVAL: "Pending approval",
  APPROVED_FOR_SOURCING: "Approved",
  SOURCING: "Sourcing",
  PROPOSALS_RECEIVED: "Proposals in",
  PROVIDER_SELECTED: "Provider selected",
  PENDING_CLIENT_APPROVAL: "Pending client",
  APPROVED: "Approved",
  CONTRACTING: "Contracting",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  AT_RISK: "At risk",
  DELIVERED: "Delivered",
  PENDING_ACCEPTANCE: "Pending acceptance",
  ACCEPTED: "Accepted",
  INVOICED: "Invoiced",
  PAID: "Paid",
  CLOSED: "Closed",
};

type BadgeVariant =
  | "default"
  | "secondary"
  | "warning"
  | "success"
  | "destructive";

function lifecycleBadgeVariant(
  status: ServiceRequirementLifecycle,
): BadgeVariant {
  if (
    [
      "DELIVERED",
      "ACCEPTED",
      "PAID",
      "CLOSED",
      "APPROVED",
      "APPROVED_FOR_SOURCING",
    ].includes(status)
  )
    return "success";
  if (
    [
      "SOURCING",
      "PROPOSALS_RECEIVED",
      "PENDING_INTERNAL_APPROVAL",
      "PENDING_CLIENT_APPROVAL",
    ].includes(status)
  )
    return "warning";
  if (["AT_RISK"].includes(status)) return "destructive";
  if (
    ["PROVIDER_SELECTED", "CONTRACTING", "ASSIGNED", "IN_PROGRESS"].includes(
      status,
    )
  )
    return "default";
  return "secondary";
}

interface WorkstreamCardProperties {
  readonly workstream: PlanningWorkstreamNode;
  readonly serviceMap: ReadonlyMap<string, PlanningServiceNode>;
}

function WorkstreamCard({ workstream, serviceMap }: WorkstreamCardProperties) {
  const services = workstream.serviceIds
    .map((id) => serviceMap.get(id))
    .filter((s): s is PlanningServiceNode => !!s);

  return (
    <div className="rounded-xl border border-rule bg-paper px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="font-medium text-sm text-ink">{workstream.name}</span>
        {workstream.progressPercent != null && (
          <span className="text-xs text-ink-5">
            {workstream.progressPercent}%
          </span>
        )}
      </div>
      {services.length > 0 ? (
        <ul className="space-y-1.5">
          {services.map((svc) => (
            <li
              key={svc.id}
              className="flex items-center justify-between gap-2"
            >
              <span className="min-w-0 flex-1 truncate text-xs text-ink-4">
                {svc.label}
              </span>
              <Badge
                className="shrink-0 text-xs"
                variant={lifecycleBadgeVariant(svc.lifecycleStatus)}
              >
                {LIFECYCLE_LABEL[svc.lifecycleStatus] ?? svc.lifecycleStatus}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-ink-5">No services defined.</p>
      )}
    </div>
  );
}

export function CapabilityView() {
  const params = useParams<{
    readonly eventId?: string;
    readonly capability?: string;
  }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const capabilitySlug =
    typeof params.capability === "string" ? params.capability : undefined;

  const capability: EventCapability | null = capabilitySlug
    ? fromCapabilitySlug(capabilitySlug)
    : null;

  const { data: allTools, isLoading: toolsLoading } = useTools(eventId);
  const { data: snapshot, isLoading: snapshotLoading } =
    usePlanningDashboardSnapshotByEvent(eventId);
  const activate = useActivateTool(eventId);
  const deactivate = useDeactivateTool(eventId);

  const capabilityTools =
    capability && allTools
      ? allTools.filter((t) => t.capability === capability)
      : [];

  const capabilityWorkstreams: readonly PlanningWorkstreamNode[] =
    capability && snapshot
      ? snapshot.workstreams.filter((w) => w.capabilityType === capability)
      : [];

  const serviceMap = new Map<string, PlanningServiceNode>(
    snapshot?.serviceGraph.nodes.map((n) => [n.id, n]) ?? [],
  );

  const isPending = activate.isPending || deactivate.isPending;
  const isLoading = toolsLoading;

  function handleToggle(toolId: string, nextActive: boolean) {
    if (nextActive) {
      activate.mutate(toolId);
    } else {
      deactivate.mutate(toolId);
    }
  }

  if (!capability) {
    return (
      <DesignShell active="workspace" useRail={false}>
        <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8">
          <p className="text-sm text-ink-4">Capability not found.</p>
        </section>
      </DesignShell>
    );
  }

  return (
    <DesignShell active="workspace" useRail={false}>
      <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14">
        {/* Back navigation */}
        {eventId && (
          <Link
            href={`/events/${eventId}/workspace`}
            className="mb-4 inline-flex items-center gap-1 text-xs text-ink-5 transition-colors hover:text-ink"
          >
            ← Workspace
          </Link>
        )}

        {/* Header */}
        <div className="mb-8">
          <h1 className="font-serif text-xl font-semibold text-ink">
            {CAPABILITY_LABELS[capability]}
          </h1>
          {!isLoading && (
            <p className="mt-1 text-sm text-ink-4">
              {capabilityTools.length} tool
              {capabilityTools.length !== 1 ? "s" : ""}
              {capabilityWorkstreams.length > 0
                ? ` · ${capabilityWorkstreams.length} workstream${capabilityWorkstreams.length !== 1 ? "s" : ""}`
                : ""}
            </p>
          )}
        </div>

        {/* Tools */}
        <div className="mb-10">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Tools
          </p>
          {isLoading ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : capabilityTools.length === 0 ? (
            <div className="rounded-xl border border-rule bg-eo-card px-4 py-6 text-center">
              <p className="text-sm text-ink-4">
                No tools assigned to this capability yet.
              </p>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {capabilityTools.map((tool) => (
                <ToolCard
                  key={tool.toolId}
                  tool={tool}
                  onToggle={(active) => handleToggle(tool.toolId, active)}
                  isPending={isPending}
                  href={eventId ? getToolPath(tool.toolId, eventId) : null}
                />
              ))}
            </div>
          )}
        </div>

        {/* Planning workstreams */}
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Planning Workstreams
          </p>
          {snapshotLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : !snapshot ? (
            <div className="rounded-xl border border-rule bg-eo-card px-4 py-6 text-center">
              <p className="text-sm text-ink-4">
                Generate a plan to see workstreams in this capability.
              </p>
            </div>
          ) : capabilityWorkstreams.length === 0 ? (
            <div className="rounded-xl border border-rule bg-eo-card px-4 py-6 text-center">
              <p className="text-sm text-ink-4">
                No workstreams are tagged to this capability.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {capabilityWorkstreams.map((ws) => (
                <WorkstreamCard
                  key={ws.id}
                  workstream={ws}
                  serviceMap={serviceMap}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </DesignShell>
  );
}
