"use client";

import { useParams } from "next/navigation";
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
      <main
        className={cn(
          "mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-10",
        )}
      >
        <header className={cn("max-w-3xl")}>
          <p
            className={cn(
              "m-0 text-xs font-semibold uppercase tracking-widest text-primary",
            )}
          >
            Concept · Final checkpoint
          </p>
          <h1
            className={cn(
              "m-0 mt-3 font-serif text-4xl font-semibold leading-tight text-foreground sm:text-5xl",
            )}
          >
            Concept Approval
          </h1>
          <p
            className={cn(
              "m-0 mt-4 max-w-2xl text-base leading-relaxed text-foreground-muted",
            )}
          >
            Turn the planning work into one frozen decision package, secure
            internal sign-off, and record the client baseline that Coordination
            can trust.
          </p>
        </header>

        {eventId ? (
          <div className={cn("mt-10")}>
            <ConceptApprovalPipeline eventId={eventId} />
          </div>
        ) : null}
      </main>
    </DesignShell>
  );
}
