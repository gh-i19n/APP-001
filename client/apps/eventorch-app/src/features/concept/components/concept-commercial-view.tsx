"use client";

import { ConceptCommercialGuardrail } from "@/features/concept/components/concept-commercial-guardrail";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { useParams } from "next/navigation";

/**
 * Owns the Concept commercial decision before review begins.
 *
 * This separates the client spending authority from the approval gate, so
 * planners set the boundary as part of defining the Concept rather than while
 * trying to send it for review.
 */
export function ConceptCommercialView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  if (!eventId) return null;

  return (
    <DesignShell active="concept">
      <PageContainer>
        {/* Same header as /events and the other Concept pages: the serif
            display title via the shared PageHeader (`display`), so the budget
            estimate opens exactly like the Brief and Brief contradictions rather than
            a hand-rolled sans heading. */}
        <PageHeader
          title="Budget estimate"
          description="Agree the spending authority for this Concept before Coordination turns it into delivery packages, supplier commitments and a working budget."
        />
        <div className={cn("mt-8")}>
          <ConceptCommercialGuardrail eventId={eventId} />
        </div>
      </PageContainer>
    </DesignShell>
  );
}
