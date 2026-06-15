"use client";

import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { EventNavigationCard } from "./event-navigation-card";

export function EventFilesView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="files" useRail={false}>
      <section className="mx-auto w-full max-w-5xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Event files
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          Files stay with their work
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Open the context that owns a document. Brief source files live with
          Understanding, while service documents live with the relevant service.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <EventNavigationCard
            actionLabel="Open Understanding"
            description="Upload, review, and revise the professional event brief and its source material."
            href={eventId ? `/events/${eventId}/plan/understanding` : "/events"}
            icon="FileText"
            title="Brief documents"
          />
          <EventNavigationCard
            actionLabel="Choose a service"
            description="Open a service to manage its requirements, vendor documents, deliverables, and costs."
            href={eventId ? `/events/${eventId}/delivery/services` : "/events"}
            icon="FolderOpen"
            title="Service documents"
          />
        </div>
      </section>
    </DesignShell>
  );
}
