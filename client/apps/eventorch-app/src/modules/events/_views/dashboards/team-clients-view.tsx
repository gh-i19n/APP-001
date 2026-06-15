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
    <DesignShell active="people" useRail={false}>
      {() => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
            <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
              People
            </div>
            <h1 className="font-serif text-3xl font-normal tracking-tight text-ink mb-1.5 m-0">
              Team &amp; Clients
            </h1>
            <p className="text-ink-4 text-sm max-w-2xl">
              Manage the planning team members and client-side contacts for this
              event.
            </p>
          </div>
          <Tabs defaultValue="team" className="gap-0">
            <TabsList className="h-10 w-full justify-start gap-0 rounded-none border-b border-rule bg-transparent px-4 sm:px-6 lg:px-10">
              <TabsTrigger
                value="team"
                className="h-full rounded-none px-4 text-sm font-medium text-ink-4 border-b-2 border-transparent data-[state=active]:text-ink data-[state=active]:border-accent data-[state=active]:bg-transparent data-[state=inactive]:border-transparent"
              >
                Planning team
              </TabsTrigger>
              <TabsTrigger
                value="clients"
                className="h-full rounded-none px-4 text-sm font-medium text-ink-4 border-b-2 border-transparent data-[state=active]:text-ink data-[state=active]:border-accent data-[state=active]:bg-transparent data-[state=inactive]:border-transparent"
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
