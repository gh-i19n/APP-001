"use client";

import { useParams } from "next/navigation";
import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import { DesignShell } from "../dashboards/shared/design-shell";
import { DeliveryPackageWorkspaceDialog } from "./delivery-package-workspace-dialog";

/** Loads one package and presents the existing package workspace as a page. */
export function PackageWorkspacePage() {
  const params = useParams<{
    readonly eventId?: string;
    readonly packageId?: string;
  }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const packageId =
    typeof params.packageId === "string" ? params.packageId : undefined;
  const workspace = useCoordinationCommercialWorkspace(eventId);
  const team = useEventTeamMembers(eventId ?? "");
  const deliveryPackage = workspace.data?.packages.find(
    (item) => item.id === packageId,
  );

  if (workspace.isLoading || team.isLoading) {
    return (
      <DesignShell active="coordination">
        <div className="flex min-h-screen items-center justify-center text-sm text-foreground-muted">
          Loading package workspace…
        </div>
      </DesignShell>
    );
  }

  if (!eventId || !deliveryPackage) {
    return (
      <DesignShell active="coordination">
        <div className="mx-auto max-w-2xl px-5 py-12">
          <h1 className="font-serif text-2xl font-semibold text-foreground">
            Package not found
          </h1>
          <p className="mt-2 text-sm text-foreground-muted">
            This package may have been removed or is not part of this event.
          </p>
        </div>
      </DesignShell>
    );
  }

  return (
    <DesignShell active="coordination">
      <DeliveryPackageWorkspaceDialog
        eventId={eventId}
        deliveryPackage={deliveryPackage}
        open
        page
        teamMembers={team.data ?? []}
        onOpenChange={() => undefined}
      />
    </DesignShell>
  );
}
