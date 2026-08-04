"use client";

import { useParams } from "next/navigation";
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
      <section
        className={cn(
          "mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10 lg:px-10",
        )}
      >
        <header className={cn("max-w-3xl")}>
          <p
            className={cn(
              "text-xs font-semibold uppercase tracking-widest text-primary",
            )}
          >
            Concept · Commercial
          </p>
          <h1
            className={cn(
              "mt-2 font-serif text-3xl font-semibold text-foreground sm:text-4xl",
            )}
          >
            Budget estimate
          </h1>
          <p
            className={cn(
              "mt-3 max-w-2xl text-sm leading-relaxed text-foreground-muted",
            )}
          >
            Agree the spending authority for this Concept before Coordination
            turns it into delivery packages, supplier commitments and a working
            budget.
          </p>
        </header>
        <div className={cn("mt-8")}>
          <ConceptCommercialGuardrail eventId={eventId} />
        </div>
      </section>
    </DesignShell>
  );
}
