"use client";

import { DesignShell } from "../dashboards/shared/design-shell";
import { BigIdeaSection } from "../planning/big-idea-section";

export function BigIdeaView() {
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
        <div className="mt-8">
          <BigIdeaSection />
        </div>
      </section>
    </DesignShell>
  );
}
