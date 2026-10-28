"use client";

import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { ClientContactsTab } from "@/features/organization/components/client-contacts-tab";
import { EventRolesTab } from "@/features/organization/components/event-roles-tab";
import { TeamRosterTab } from "@/features/organization/components/team-roster-tab";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  WorkspaceTabs,
  WorkspaceTabPanel,
  WorkspaceTabList,
  WorkspaceTab,
} from "@eventorch/ui/components/workspace-tabs";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

export function EventTeamAndClientsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const authorization = useEventAuthorization(eventId);
  const isLeadPlanner = authorization.data?.myEventRole === "LEAD_PLANNER";
  const requestedTab = searchParams.get("tab");
  const activeTab =
    requestedTab === "clients"
      ? "clients"
      : requestedTab === "roles" && isLeadPlanner
        ? "roles"
        : "team";
  const checkingRoleAccess =
    requestedTab === "roles" && authorization.isLoading;
  const roleAccessError = requestedTab === "roles" && authorization.isError;

  useEffect(() => {
    if (
      !eventId ||
      requestedTab !== "roles" ||
      !authorization.isSuccess ||
      isLeadPlanner
    )
      return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", "team");
    router.replace(`?${next.toString()}`, { scroll: false });
  }, [
    authorization.isSuccess,
    eventId,
    isLeadPlanner,
    requestedTab,
    router,
    searchParams,
  ]);

  return (
    <DesignShell active="people">
      {() => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <PageContainer className="border-b border-border/50 pb-6 pt-6 lg:pt-8">
            <PageHeader
              title="People"
              description={
                isLeadPlanner
                  ? "Manage your planning team, client contacts, and custom roles for this event."
                  : "Manage your planning team and client contacts for this event."
              }
            />
          </PageContainer>
          {checkingRoleAccess ? (
            <PageContainer className="py-6">
              <LoadingSkeleton
                className="h-32 w-full"
                aria-label="Checking role access"
              />
            </PageContainer>
          ) : roleAccessError ? (
            <PageContainer className="py-6">
              <div
                role="alert"
                className="rounded-lg border border-border bg-surface p-5"
              >
                <p className="font-medium">Your access could not be checked.</p>
                <p className="mt-1 text-sm text-foreground-muted">
                  Try again to open this page.
                </p>
                <ActionButton
                  type="button"
                  variant="outline"
                  className="mt-3"
                  onClick={() => void authorization.refetch()}
                >
                  Try again
                </ActionButton>
              </div>
            </PageContainer>
          ) : (
            <WorkspaceTabs
              value={activeTab}
              onValueChange={(value) => {
                if (value === "roles" && !isLeadPlanner) return;
                const next = new URLSearchParams(searchParams.toString());
                next.set("tab", value);
                router.replace(`?${next.toString()}`, { scroll: false });
              }}
              className="mx-auto max-w-7xl gap-0"
            >
              <WorkspaceTabList className="mx-4 mt-12 sm:mx-6" variant="pill">
                <WorkspaceTab value="team">Planning team</WorkspaceTab>
                <WorkspaceTab value="clients">Client contacts</WorkspaceTab>
                {isLeadPlanner && (
                  <WorkspaceTab value="roles">Custom roles</WorkspaceTab>
                )}
              </WorkspaceTabList>
              <WorkspaceTabPanel value="team" className="mt-0">
                {eventId ? <TeamRosterTab eventId={eventId} /> : null}
              </WorkspaceTabPanel>
              <WorkspaceTabPanel value="clients" className="mt-0">
                {eventId ? <ClientContactsTab eventId={eventId} /> : null}
              </WorkspaceTabPanel>
              {isLeadPlanner && (
                <WorkspaceTabPanel value="roles" className="mt-0">
                  {eventId ? <EventRolesTab eventId={eventId} /> : null}
                </WorkspaceTabPanel>
              )}
            </WorkspaceTabs>
          )}
        </div>
      )}
    </DesignShell>
  );
}
