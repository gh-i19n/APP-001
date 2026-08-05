"use client";

import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { usePlanningDashboardSnapshotByEvent } from "../../../hooks/use-corporate-plan";
import { WorkspaceShell } from "./workspace-shell";
import { ServiceEditDialog } from "./service-edit-dialog";
import { ServiceWorkspaceShell } from "./service-workspace-shell";
import { buildWorkspaceSeed } from "./workspace-seed";

export function ServiceWorkspacePage() {
  const params = useParams<{ eventId: string; serviceId: string }>();
  const eventId = params.eventId;
  const serviceId = params.serviceId;
  const servicesHref = `/events/${eventId}/coordination/services`;
  const [editOpen, setEditOpen] = useState(false);

  const snapshot = usePlanningDashboardSnapshotByEvent(eventId);

  if (snapshot.isFetching && !snapshot.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!snapshot.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface text-center px-6">
        <p className="text-sm text-foreground-muted">
          No planning snapshot available for this event.
        </p>
        <Link
          href={servicesHref}
          className="text-sm text-primary underline underline-offset-2"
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface text-center px-6">
        <p className="text-sm text-foreground-muted">Service not found.</p>
        <Link
          href={servicesHref}
          className="text-sm text-primary underline underline-offset-2"
        >
          Back to services
        </Link>
      </div>
    );
  }

  const capability =
    snapshot.data.capabilities.find(
      (node) => node.capability === service.capabilityType,
    ) ?? null;
  const planId = snapshot.data.overview.planId;
  const eventName = snapshot.data.overview.eventName ?? "Event";
  const initialData = buildWorkspaceSeed(service, snapshot.data);
  const approved = snapshot.data.overview.status === "PLANNING_APPROVED";
  const serviceOptions = snapshot.data.serviceGraph.nodes
    .filter((node) => node.id !== service.id)
    .map((node) => ({ id: node.id, label: node.label }));
  const capabilityOptions = snapshot.data.capabilities.map((node) => ({
    id: node.capability,
    label: node.name,
  }));

  return (
    <WorkspaceShell
      service={service}
      eventId={eventId}
      eventName={eventName}
      capability={capability}
      actions={
        approved ? undefined : (
          <MainButton
            onClick={() => setEditOpen(true)}
            size="sm"
            type="button"
            variant="outline"
          >
            <Icon className="mr-1.5" name="Pencil" size={12} />
            Edit service
          </MainButton>
        )
      }
    >
      <ServiceWorkspaceShell
        service={service}
        planId={planId}
        eventId={eventId}
        mode="planner"
        initialData={initialData}
      />
      <ServiceEditDialog
        eventId={eventId}
        onOpenChange={setEditOpen}
        open={editOpen}
        planId={planId}
        service={service}
        services={serviceOptions}
        capabilities={capabilityOptions}
      />
    </WorkspaceShell>
  );
}
