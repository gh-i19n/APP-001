"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import { MainButton } from "@eventorch/ui/lib/button";
import Link from "next/link";
import { useState } from "react";
import { PlanGenerationLoader } from "../../components/plan-generation-loader";
import type { PlanGenerationPhase } from "../../types/plan-generation";
import { CreateEventForm } from "./create-event-form";
import { EventPromptInput } from "./event-prompt-input";

type Mode = "choose" | "brief" | "details";

interface CreateEventChooserViewProperties {
  readonly showBreadcrumb?: boolean;
  readonly heading?: string;
  readonly description?: string;
  readonly onCreated?: (eventSlug: string) => void;
  readonly initialPrompt?: string;
  readonly initialMode?: Mode;
}

/**
 * The single New-event entry. One deliberate choice — start from a brief
 * (paste/upload → the brief is analysed into a Brief Understanding) or start
 * from details (the manual form) — both create one real event and land the
 * planner inside it. Reused from both `/events/new` (default props) and the
 * onboarding wizard (custom heading, no breadcrumb, onCreated callback).
 */
export function CreateEventChooserView({
  showBreadcrumb = true,
  heading = "New event",
  description,
  onCreated,
  initialPrompt,
  initialMode = "choose",
}: CreateEventChooserViewProperties = {}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [generationPhase, setGenerationPhase] =
    useState<PlanGenerationPhase | null>(null);

  if (generationPhase !== null) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-4">
        <PlanGenerationLoader phase={generationPhase} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
      {showBreadcrumb ? (
        <nav className="flex items-center gap-2 text-sm text-foreground-muted">
          <Link className="hover:text-foreground" href="/events">
            Events
          </Link>
          <Icon name="ChevronRight" size={14} />
          <span className="text-foreground">New event</span>
        </nav>
      ) : null}

      <div>
        <h1 className="font-serif text-3xl font-semibold text-foreground">
          {heading}
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          {description ??
            (mode === "choose"
              ? "Start from a client brief, or enter the event details yourself."
              : mode === "brief"
                ? "Paste or upload the brief — Eventorch reads it into a shared Brief Understanding."
                : "Enter what you know now. You can upload a brief later to enrich it.")}
        </p>
      </div>

      {mode === "choose" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <ChoiceCard
            description="Paste or upload the client's brief. Eventorch extracts the facts and drafts the Brief Understanding."
            icon="FileText"
            onClick={() => setMode("brief")}
            title="Start from a brief"
          />
          <ChoiceCard
            description="Fill in the event details yourself. Add a brief afterwards whenever you have one."
            icon="Edit"
            onClick={() => setMode("details")}
            title="Start from details"
          />
        </div>
      ) : mode === "brief" ? (
        <div className="space-y-4">
          <EventPromptInput
            initialValue={initialPrompt}
            onCreated={onCreated}
            onPhaseChange={setGenerationPhase}
          />
          <BackButton onClick={() => setMode("choose")} />
        </div>
      ) : (
        <CreateEventForm onCancel={() => setMode("choose")} onCreated={onCreated} />
      )}
    </div>
  );
}

/**
 * One selectable card in the "choose" step (start from a brief vs. start
 * from details). It's a big clickable area rather than a small button, so we
 * still route it through MainButton for consistent focus/disabled handling,
 * but override the layout classes so it keeps its card shape instead of a
 * typical button shape.
 */
function ChoiceCard({
  title,
  description,
  icon,
  onClick,
}: {
  readonly title: string;
  readonly description: string;
  readonly icon: AnyIconName;
  readonly onClick: () => void;
}) {
  return (
    <MainButton
      className="group h-full min-h-52 whitespace-normal flex-col items-start justify-start gap-3 rounded-xl border border-border bg-surface p-6 text-left shadow-none hover:border-primary hover:bg-surface-subtle"
      onClick={onClick}
      type="button"
      variant="ghost"
    >
      <span className="grid size-10 place-items-center rounded-lg bg-primary-subtle text-primary">
        <Icon name={icon} size={18} />
      </span>
      <span className="text-base font-semibold text-foreground">{title}</span>
      <span className="max-w-prose whitespace-normal text-sm leading-relaxed text-foreground-muted">{description}</span>
      <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-medium text-primary">
        Continue
        <Icon
          className="transition-transform group-hover:translate-x-0.5"
          name="ChevronRight"
          size={12}
        />
      </span>
    </MainButton>
  );
}

/** Small text-only link back to the "choose" step from the brief-input mode. */
function BackButton({ onClick }: { readonly onClick: () => void }) {
  return (
    <MainButton
      className="h-auto gap-1 p-0 text-xs font-medium text-foreground-muted shadow-none hover:bg-transparent hover:text-foreground"
      onClick={onClick}
      type="button"
      variant="ghost"
    >
      <Icon name="ChevronLeft" size={12} />
      Back to choices
    </MainButton>
  );
}
