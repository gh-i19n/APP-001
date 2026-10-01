"use client";

import { useParams } from "next/navigation";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useCoordinationCommercialPackageWorkspace } from "../../hooks/use-corporate-plan";
import { PackageWorkspaceNotFoundError } from "../../services/corporate-event-plan.service";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import { DesignShell } from "../dashboards/shared/design-shell";
import { DeliveryPackageWorkspaceDialog } from "./delivery-package-workspace-dialog";
import { PageContainer } from "@eventorch/ui/components/page-container";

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
  const workspace = useCoordinationCommercialPackageWorkspace(
    eventId,
    packageId,
  );
  const team = useEventTeamMembers(eventId ?? "");
  const deliveryPackage = workspace.data?.deliveryPackage;
  const breadcrumbPageLabel = packageId
    ? deliveryPackage?.name ?? "Package"
    : undefined;
  const packageNotFound =
    workspace.error instanceof PackageWorkspaceNotFoundError;

  if ((workspace.isError && !packageNotFound) || team.isError) {
    return (
      <DesignShell
        active="coordination"
        breadcrumbPageLabel={breadcrumbPageLabel}
      >
        <PageContainer as="main" className="py-12">
          <EmptyState
            className={cn("bg-surface border border-border")}
            icon={<Icon name="AlertCircle" size={20} />}
            title="Couldn't load package workspace"
            description="The package details could not be loaded. Retry to reconnect to this event."
            actions={
              <MainButton
                variant="primary"
                onClick={() => {
                  if (workspace.isError) void workspace.refetch();
                  if (team.isError) void team.refetch();
                }}
              >
                Try again
              </MainButton>
            }
          />
        </PageContainer>
      </DesignShell>
    );
  }

  if (workspace.isLoading || team.isLoading) {
    return (
      <DesignShell
        active="coordination"
        breadcrumbPageLabel={breadcrumbPageLabel}
      >
        <PageContainer as="main" className="flex min-h-screen items-center justify-center py-12 text-sm text-foreground-muted">
          Loading package workspace…
        </PageContainer>
      </DesignShell>
    );
  }

  if (!eventId || packageNotFound || !deliveryPackage) {
    return (
      <DesignShell
        active="coordination"
        breadcrumbPageLabel={breadcrumbPageLabel}
      >
        <PageContainer as="main" className="py-12">
          <h1 className="font-sans text-2xl font-semibold text-foreground">
            Package not found
          </h1>
          <p className="mt-2 text-sm text-foreground-muted">
            This package may have been removed or is not part of this event.
          </p>
        </PageContainer>
      </DesignShell>
    );
  }

  if (deliveryPackage.lifecycleStatus === "CANCELLED") {
    return (
      <DesignShell
        active="coordination"
        breadcrumbPageLabel={breadcrumbPageLabel}
      >
        <PageContainer as="main">
          <EmptyState
            className={cn("bg-surface border border-border")}
            icon={<Icon name="Briefcase" size={20} />}
            title="This package is archived"
            description="Its tasks, outputs, team responsibilities, and provider work are no longer active. Open Master Plan to review the event's archived package history."
            actions={
              <MainButton
                href={`/events/${eventId}/coordination/master-plan`}
                variant="primary"
              >
                Back to Master Plan
              </MainButton>
            }
          />
        </PageContainer>
      </DesignShell>
    );
  }

  return (
    <DesignShell
      active="coordination"
      breadcrumbPageLabel={breadcrumbPageLabel}
    >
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
