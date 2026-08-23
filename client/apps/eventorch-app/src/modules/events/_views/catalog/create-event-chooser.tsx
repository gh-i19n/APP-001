"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button";
import { PageHeader } from "@eventorch/ui/components/page-header";
import Link from "next/link";
import { useState } from "react";
import { PlanGenerationLoader } from "../../components/plan-generation-loader";
import type { PlanGenerationPhase } from "../../types/plan-generation";
import { CreateEventForm } from "./create-event-form";
import { EventPromptInput } from "./event-prompt-input";

type Mode = "brief" | "details";

interface CreateEventChooserViewProperties {
  readonly showBreadcrumb?: boolean;
  readonly heading?: string;
  readonly description?: string;
  readonly onCreated?: (eventSlug: string) => void;
  readonly initialPrompt?: string;
  readonly initialMode?: Mode;
}

/**
 * The single New-event entry. The brief is the hero path — paste/upload and
 * Eventorch reads it into a Brief Understanding — with the manual details
 * form demoted to a quiet secondary affordance. Both create one real event
 * and land the planner inside it. Reused from both `/events/new` (default
 * props) and the onboarding wizard (custom heading, no breadcrumb,
 * onCreated callback).
 */
export function CreateEventChooserView({
  showBreadcrumb = true,
  heading = "New event",
  description,
  onCreated,
  initialPrompt,
  initialMode = "brief",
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
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      {showBreadcrumb ? (
        <nav className="flex items-center gap-2 text-sm text-foreground-muted">
          <Link className="hover:text-foreground" href="/events">
            Events
          </Link>
          <Icon name="ArrowRight2" size={14} />
          <span className="text-foreground">New event</span>
        </nav>
      ) : null}

      <PageHeader
        eyebrow={showBreadcrumb ? "CATALOG · NEW EVENT" : undefined}
        title={heading}
        description={
          description ??
          (mode === "brief"
            ? "Start from a client brief, or enter the event details yourself."
            : "Enter what you know now. You can upload a brief later to enrich it.")
        }
      />

      {mode === "brief" ? (
        <div className="space-y-8">
          <EventPromptInput
            initialValue={initialPrompt}
            onCreated={onCreated}
            onPhaseChange={setGenerationPhase}
          />

          <div className="border-t border-border pt-6">
            <MainButton
              ariaLabel="Enter event details manually"
              className="h-auto flex-wrap items-center gap-2 p-0 text-left text-sm font-medium text-foreground-muted hover:bg-transparent hover:text-foreground"
              onClick={() => setMode("details")}
              type="button"
              variant="ghost"
            >
              <Icon name="Edit" size={15} />
              Enter details manually
            </MainButton>
            <p className="m-0 mt-1.5 text-sm leading-relaxed text-foreground-muted/80">
              Add a brief afterwards whenever you have one.
            </p>
          </div>
        </div>
      ) : (
        <CreateEventForm onCancel={() => setMode("brief")} onCreated={onCreated} />
      )}
    </div>
  );
}