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
            <h1 className="m-0 mb-1.5 font-sans text-3xl font-normal tracking-tight text-foreground">
              Team &amp; Clients
            </h1>
            <p className="m-0 max-w-2xl text-sm text-foreground-muted">
              Manage who can participate in this event and which client
              stakeholders can access shared progress.
            </p>
          </div>
          <Tabs defaultValue="team" className="mx-auto max-w-7xl gap-0">
            {/* Pill segmented control (the app-wide tab style). The variant owns
                the track and active-pill treatment, so no per-trigger styling is
                repeated here — see tabs.tsx. */}
            <TabsList className="mt-2" variant="pill">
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
