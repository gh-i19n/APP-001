"use client";

import { useParams } from "next/navigation";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ConceptCommercialGuardrail } from "./concept-commercial-guardrail";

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
      <div
        className={cn(
          "mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10",
        )}
      >
        {/* Same header as /events and the other Concept pages: the serif
            display title via the shared PageHeader (`display`), so the budget
            estimate opens exactly like the Brief and Open Questions rather than
            a hand-rolled sans heading. */}
        <PageHeader
          display
          eyebrow="Concept · Commercial"
          title="Budget estimate"
          description="Agree the spending authority for this Concept before Coordination turns it into delivery packages, supplier commitments and a working budget."
        />
        <div className={cn("mt-8")}>
          <ConceptCommercialGuardrail eventId={eventId} />
        </div>
      </div>
    </DesignShell>
  );
}
