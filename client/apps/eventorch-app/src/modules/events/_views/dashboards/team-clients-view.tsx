"use client";

import { useParams } from "next/navigation";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { DesignShell } from "./shared/design-shell";
import { TeamRosterTab } from "./team-roster-tab";
import { ClientContactsTab } from "./client-contacts-tab";

export function EventTeamAndClientsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="people">
      {() => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="mx-auto max-w-7xl border-b border-border/50 px-4 pb-6 pt-6 sm:px-6 lg:pt-8">
            <PageHeader
              title="Team & Clients"
              description="Manage who can participate in this event and which client stakeholders can access shared progress."
            />
          </div>
          <Tabs defaultValue="team" className="mx-auto max-w-7xl gap-0">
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
