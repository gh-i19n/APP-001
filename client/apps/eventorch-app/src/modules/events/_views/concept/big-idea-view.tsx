"use client";

import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { BigIdeaSection } from "../planning/big-idea-section";
import { ObjectivesEditor } from "../dashboards/objectives-editor";
import { ObjectivesDraftBanner } from "../dashboards/objectives-draft-banner";
import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";

export function BigIdeaView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;

  return (
    <DesignShell active="concept">
      <section className="mx-auto w-full max-w-6xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Concept
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          Big Idea
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Turn the confirmed brief into a reviewable event strategy and client
          concept.
        </p>
        {planId ? (
          <>
            <ObjectivesDraftBanner
              className="mt-8"
              eventId={eventId}
              planId={planId}
            />
            <div className="mt-8 rounded-xl border border-rule bg-paper p-4">
              <ObjectivesEditor planId={planId} eventId={eventId} />
            </div>
          </>
        ) : null}
        <div className="mt-8">
          <BigIdeaSection />
        </div>
      </section>
    </DesignShell>
  );
}
