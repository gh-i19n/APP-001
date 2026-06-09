"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { usePlanningDashboardSnapshotByEvent } from "../../../hooks/use-corporate-plan";
import { WorkspaceShell } from "./workspace-shell";
import { ServiceWorkspaceShell } from "./service-workspace-shell";
import { buildWorkspaceSeed } from "./workspace-seed";

export function ServiceWorkspacePage() {
  const params = useParams<{ eventId: string; serviceId: string }>();
  const eventId = params.eventId;
  const serviceId = params.serviceId;
  const servicesHref = `/events/${eventId}/planning/services`;

  const snapshot = usePlanningDashboardSnapshotByEvent(eventId);

  if (snapshot.isFetching && !snapshot.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <div className="size-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!snapshot.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper text-center px-6">
        <p className="text-sm text-ink-4">
          No planning snapshot available for this event.
        </p>
        <Link
          href={servicesHref}
          className="text-sm text-accent underline underline-offset-2"
        >
          Back to services
        </Link>
      </div>
    );
  }

  const service = snapshot.data.serviceGraph.nodes.find(
    (s) => s.id === serviceId,
  );

  if (!service) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper text-center px-6">
        <p className="text-sm text-ink-4">Service not found.</p>
        <Link
          href={servicesHref}
          className="text-sm text-accent underline underline-offset-2"
        >
          Back to services
        </Link>
      </div>
    );
  }

  const workstream =
    snapshot.data.workstreams.find((w) => w.id === service.workstreamId) ??
    null;
  const planId = snapshot.data.overview.planId;
  const eventName = snapshot.data.overview.eventName ?? "Event";
  const initialData = buildWorkspaceSeed(service, snapshot.data);

  return (
    <WorkspaceShell
      service={service}
      eventId={eventId}
      eventName={eventName}
      workstream={workstream}
    >
      <ServiceWorkspaceShell
        service={service}
        planId={planId}
        eventId={eventId}
        mode="planner"
        initialData={initialData}
      />
    </WorkspaceShell>
  );
}
