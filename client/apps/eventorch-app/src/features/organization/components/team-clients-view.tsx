"use client";

import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { ClientContactsTab } from "@/features/organization/components/client-contacts-tab";
import { EventRolesTab } from "@/features/organization/components/event-roles-tab";
import { TeamRosterTab } from "@/features/organization/components/team-roster-tab";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/primitives/tabs";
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
              <Skeleton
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
            <Tabs
              value={activeTab}
              onValueChange={(value) => {
                if (value === "roles" && !isLeadPlanner) return;
                const next = new URLSearchParams(searchParams.toString());
                next.set("tab", value);
                router.replace(`?${next.toString()}`, { scroll: false });
              }}
              className="mx-auto max-w-7xl gap-0"
            >
              <TabsList className="mx-4 mt-12 sm:mx-6" variant="pill">
                <TabsTrigger value="team">Planning team</TabsTrigger>
                <TabsTrigger value="clients">Client contacts</TabsTrigger>
                {isLeadPlanner && (
                  <TabsTrigger value="roles">Custom roles</TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="team" className="mt-0">
                {eventId ? <TeamRosterTab eventId={eventId} /> : null}
              </TabsContent>
              <TabsContent value="clients" className="mt-0">
                {eventId ? <ClientContactsTab eventId={eventId} /> : null}
              </TabsContent>
              {isLeadPlanner && (
                <TabsContent value="roles" className="mt-0">
                  {eventId ? <EventRolesTab eventId={eventId} /> : null}
                </TabsContent>
              )}
            </Tabs>
          )}
        </div>
      )}
    </DesignShell>
  );
}
