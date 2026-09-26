"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { DesignShell } from "./shared/design-shell";
import { TeamRosterTab } from "./team-roster-tab";
import { ClientContactsTab } from "./client-contacts-tab";

export function EventTeamAndClientsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const activeTab = searchParams.get("tab") === "clients" ? "clients" : "team";

  return (
    <DesignShell active="people">
      {() => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <PageContainer className="border-b border-border/50 pb-6 pt-6 lg:pt-8">
            <PageHeader
              title="Team & Clients"
              description="Manage the people involved in this event and the client contacts who can receive review requests."
            />
          </PageContainer>
          <Tabs
            value={activeTab}
            onValueChange={(value) => {
              const next = new URLSearchParams(searchParams.toString());
              next.set("tab", value);
              router.replace(`?${next.toString()}`, { scroll: false });
            }}
            className="mx-auto max-w-7xl gap-0"
          >
            <TabsList className="mx-4 mt-12 sm:mx-6" variant="pill">
              <TabsTrigger value="team">Planning team</TabsTrigger>
              <TabsTrigger value="clients">Client contacts</TabsTrigger>
            </TabsList>
            <TabsContent value="team" className="mt-0">
              {eventId ? <TeamRosterTab eventId={eventId} /> : null}
            </TabsContent>
            <TabsContent value="clients" className="mt-0">
              {eventId ? <ClientContactsTab eventId={eventId} /> : null}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </DesignShell>
  );
}
