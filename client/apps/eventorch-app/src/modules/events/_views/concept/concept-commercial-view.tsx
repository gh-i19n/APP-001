"use client";

import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ConceptCommercialGuardrail } from "./concept-commercial-guardrail";
import { ConceptWorkflowContext } from "./concept-workflow-context";

/**
 * Owns the Concept commercial decision before review begins.
 *
 * This separates the client spending authority from the approval gate, so
 * planners set the boundary as part of defining the Concept rather than while
 * trying to send it for review.
 */
export function ConceptCommercialView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === "string" ? params.eventId : undefined;

  if (!eventId) return null;

  return (
    <DesignShell active="concept">
      <ConceptWorkflowContext currentStep="commercial-boundary" />
      <section className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">Concept</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">Commercial boundary</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Set the client-approved spending authority that Coordination will plan within.
        </p>
        <section className="mt-8 max-w-7xl">
          <ConceptCommercialGuardrail eventId={eventId} state="active" stepNumber={1} />
        </section>
      </section>
    </DesignShell>
  );
}
