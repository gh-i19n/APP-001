"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { FeatureCard } from "../components/feature-card";
import { EventPromptInput } from "./event-prompt-input";

function DecorativeBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-full bg-primary/5 blur-3xl" />
      <div className="absolute -bottom-32 left-0 h-[24rem] w-[24rem] rounded-full bg-secondary/5 blur-3xl" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-transparent to-background" />
    </div>
  );
}

export function EventIntakeView() {
  return (
    <>
      <DecorativeBackground />
      <div className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4">
        <div className="flex flex-1 flex-col items-center justify-center py-12">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
              <Icon name="LucideSparkles" size={14} />
              AI-powered event planning
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              What are you planning?
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Describe your event in plain language and Eventorch will
              generate a complete service blueprint with dependencies,
              budgets, and timelines.
            </p>
          </div>

          <div className="mt-10 grid w-full max-w-3xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              description="Turn a brief into a structured service plan with dependencies and schedules."
              icon="LucideSparkles"
              title="AI plan generation"
            />
            <FeatureCard
              description="Assign providers, send invitations, and track confirmations."
              icon="Profile2User"
              title="Vendor coordination"
            />
            <FeatureCard
              description="Track spending, forecast costs, and stay within budget."
              icon="WalletMoney"
              title="Budget control"
            />
            <FeatureCard
              description="Monitor live delivery, manage risks, and track progress."
              icon="Play"
              title="Live execution"
            />
          </div>
        </div>

        <div className="pb-8">
          <EventPromptInput />
        </div>
      </div>
    </>
  );
}
