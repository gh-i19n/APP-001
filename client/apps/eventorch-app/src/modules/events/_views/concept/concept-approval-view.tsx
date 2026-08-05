"use client";

import { useParams } from "next/navigation";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ConceptApprovalPipeline } from "./concept-approval-pipeline";

/**
 * Provides the dedicated Concept governance workspace. This page deliberately
 * does not use the generic lifecycle gate shell: Concept has a real two-stage
 * approval process, so its header, readiness, decisions, and handover belong
 * in one coherent dossier rather than a generic checklist plus add-on panel.
 */
export function ConceptApprovalView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="concept">
      {/* The workspace shell already owns the page's <main> landmark, so this
          is a plain <div> like every sibling Concept page rather than a second,
          nested main. */}
      <div
        className={cn(
          "mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10",
        )}
      >
        {/* Same header as /events and the other Concept pages: the serif
            display title via the shared PageHeader (`display`). The previous
            hand-rolled h1 had drifted to text-4xl/5xl semibold with a text-base
            description; PageHeader restores the one shared title scale. */}
        <PageHeader
          display
          eyebrow="Concept · Final checkpoint"
          title="Concept Approval"
          description="Turn the planning work into one frozen decision package, secure internal sign-off, and record the client baseline that Coordination can trust."
        />

        {eventId ? (
          <div className={cn("mt-10")}>
            <ConceptApprovalPipeline eventId={eventId} />
          </div>
        ) : null}
      </div>
    </DesignShell>
  );
}
