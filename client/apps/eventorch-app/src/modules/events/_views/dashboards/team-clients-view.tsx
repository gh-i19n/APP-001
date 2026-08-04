"use client";

import { useParams } from "next/navigation";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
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
          <div className="mx-auto max-w-7xl border-b border-border px-4 pb-5 pt-6 sm:px-6 lg:pb-6 lg:pt-8">
            <div className="mb-2 text-xs font-medium text-foreground-muted">
              People
            </div>
            <h1 className="m-0 mb-1.5 font-serif text-3xl font-normal tracking-tight text-foreground">
              Team &amp; Clients
            </h1>
            <p className="m-0 max-w-2xl text-sm text-foreground-muted">
              Manage who can participate in this event and which client
              stakeholders can access shared progress.
            </p>
          </div>
          <Tabs defaultValue="team" className="mx-auto max-w-7xl gap-0">
            <TabsList className="h-11 w-full justify-start gap-1 rounded-none border-b border-border bg-transparent px-4 sm:px-6">
              <TabsTrigger
                value="team"
                className="h-full rounded-none border-b-2 border-transparent px-4 text-sm font-medium text-foreground-muted data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=inactive]:border-transparent"
              >
                Planning team
              </TabsTrigger>
              <TabsTrigger
                value="clients"
                className="h-full rounded-none border-b-2 border-transparent px-4 text-sm font-medium text-foreground-muted data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=inactive]:border-transparent"
              >
                Client contacts
              </TabsTrigger>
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
