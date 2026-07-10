"use client";

import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { EventNavigationCard } from "../navigation/event-navigation-card";

export function DocumentsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="documents">
      <section className="mx-auto w-full max-w-5xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Documents
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          Documents stay with their work
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Open the context that owns a document. Brief source files live with
          the Brief Understanding, while service documents live with the
          relevant service.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <EventNavigationCard
            actionLabel="Open Brief Understanding"
            description="Upload, review, and revise the professional event brief and its source material."
            href={eventId ? `/events/${eventId}/concept/brief` : "/events"}
            icon="FileText"
            title="Brief documents"
          />
          <EventNavigationCard
            actionLabel="Choose a service"
            description="Open a service to manage its requirements, vendor documents, deliverables, and costs."
            href={
              eventId ? `/events/${eventId}/coordination/services` : "/events"
            }
            icon="FolderOpen"
            title="Service documents"
          />
        </div>
      </section>
    </DesignShell>
  );
}
