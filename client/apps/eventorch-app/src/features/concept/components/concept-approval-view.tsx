"use client";

import { ConceptApprovalPipeline } from "@/features/concept/components/concept-approval-pipeline";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { useParams } from "next/navigation";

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
      <PageContainer>
        {/* Same header as /events and the other Concept pages: the serif
            display title via the shared PageHeader (`display`). The previous
            hand-rolled h1 had drifted to text-4xl/5xl semibold with a text-base
            description; PageHeader restores the one shared title scale. */}
        <PageHeader
          title="Concept Approval"
          description="Turn the planning work into one decision package, have a teammate review it, and record the client-approved baseline for Coordination."
        />

        {eventId && (
          <div className={cn("mt-10")}>
            <ConceptApprovalPipeline eventId={eventId} />
          </div>
        )}
      </PageContainer>
    </DesignShell>
  );
}
