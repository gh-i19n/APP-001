"use client";

import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { BigIdeaSection } from "../planning/big-idea-section";
import { ClarificationQuestionsPanel } from "../planning/clarification-questions-panel";

export function PlanStrategyView() {
  return (
    <DesignShell active="plan" useRail={false}>
      <section className="mx-auto w-full max-w-6xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Plan
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          Strategy and Big Idea
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Turn the confirmed brief into a reviewable event strategy and client
          concept.
        </p>
        <div className="mt-8">
          <BigIdeaSection />
        </div>
      </section>
    </DesignShell>
  );
}

export function PlanOpenItemsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="plan" useRail={false}>
      <section className="mx-auto w-full max-w-6xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Plan
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          Open Items and Clarifications
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Assign unresolved questions, discuss them in context, and convert the
          answers into plan changes.
        </p>
        {eventId ? (
          <div className="mt-8">
            <ClarificationQuestionsPanel
              eventId={eventId}
              layout="list"
              resolvedOnly={false}
              showHeader={false}
              showSectionIntro
            />
          </div>
        ) : null}
      </section>
    </DesignShell>
  );
}
