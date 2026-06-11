"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState } from "react";
import { PlanGenerationLoader } from "../../components/plan-generation-loader";
import type { PlanGenerationPhase } from "../../types/plan-generation";
import { EventPromptInput } from "./event-prompt-input";

export function HomePageView() {
  const [generationPhase, setGenerationPhase] =
    useState<PlanGenerationPhase | null>(null);
  const isGenerating = generationPhase !== null;

  return (
    <div className="flex min-h-dvh flex-col">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-40 right-0 h-[40rem] w-160 rounded-full bg-primary/3 blur-3xl" />
        <div className="absolute -bottom-32 left-0 h-112 w-112 rounded-full bg-secondary/3 blur-3xl" />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8">
        {isGenerating ? (
          <div className="w-full max-w-3xl">
            <PlanGenerationLoader phase={generationPhase} />
          </div>
        ) : (
          <div className="text-center max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
              <Icon name="LucideSparkles" size={14} />
              AI-Powered Corporate Event Planning
            </span>

            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Plan extraordinary
              <br />
              corporate events
            </h1>

            <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
              Describe your event in plain language and Eventorch will generate
              a complete planning blueprint with workstreams, services, and
              readiness scores.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <Feature
                icon="LucideSparkles"
                title="AI Extraction"
                desc="Reads your brief and pulls out key facts"
              />
              <Feature
                icon="Element3"
                title="Plan Generation"
                desc="Builds workstreams, services, and dependencies"
              />
              <Feature
                icon="CheckCircle2"
                title="Readiness Scoring"
                desc="Knows what is missing before it becomes a problem"
              />
            </div>
          </div>
        )}
      </div>

      <div className="px-4 pb-8">
        <div className="mx-auto max-w-2xl">
          <EventPromptInput onPhaseChange={setGenerationPhase} />
        </div>
      </div>
    </div>
  );
}

function Feature({
  icon,
  title,
  desc,
}: {
  icon: "LucideSparkles" | "Element3" | "CheckCircle2";
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-4 text-left backdrop-blur">
      <Icon name={icon} size={20} className="text-primary mb-2" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
    </div>
  );
}
