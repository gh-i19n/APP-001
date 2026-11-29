"use client";

import { PlanGenerationLoader } from "@/features/concept/components/plan-generation-loader";
import { CreateEventForm } from "@/features/event-catalog/components/create-event-form";
import { EventCatalogShell } from "@/features/event-catalog/components/event-catalog-shell";
import { EventPromptInput } from "@/features/event-catalog/components/event-prompt-input";
import type { PlanGenerationPhase } from "@eventorch/api/contracts/plan-generation";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { PageHeader } from "@eventorch/ui/components/page-header";
import Link from "next/link";
import { useState } from "react";

type Mode = "brief" | "details";

interface CreateEventChooserViewProperties {
  readonly showBreadcrumb?: boolean;
  readonly heading?: string;
  readonly description?: string;
  readonly onCreated?: (eventSlug: string) => void;
  readonly initialMode?: Mode;
  readonly centerInViewport?: boolean;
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
  initialMode = "brief",
  centerInViewport = true,
}: CreateEventChooserViewProperties = {}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [hasOpenedDetails, setHasOpenedDetails] = useState(
    initialMode === "details",
  );
  const [generationPhase, setGenerationPhase] =
    useState<PlanGenerationPhase | null>(null);

  const content = (
    <>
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
        title={heading}
        description={
          description ??
          (mode === "brief"
            ? "Create an event from a client brief, or enter the details yourself."
            : "Enter what you know now. You can upload a brief later to enrich it.")
        }
      />

      {generationPhase !== null ? (
        <div
          className="flex items-center justify-center"
          data-creation-progress="true"
        >
          <PlanGenerationLoader phase={generationPhase} />
        </div>
      ) : null}

      <div hidden={generationPhase !== null}>
        <div className="space-y-8" hidden={mode !== "brief"}>
          <EventPromptInput
            onCreated={onCreated}
            onPhaseChange={setGenerationPhase}
          />
          <div className="flex flex-col gap-2">
            <p className="m-0 text-sm text-foreground-muted">Don&apos;t have a brief yet? Describe your idea and build one first.</p>
            <ActionButton href="/brief-builder" variant="outline" icon={<Icon name="LucideSparkles" size={16} />} isLeftIconVisible>Build an event brief</ActionButton>
          </div>

          <div className="rounded-lg bg-surface-subtle p-4">
            <ActionButton
              ariaLabel="Enter event details manually"
              className="h-auto flex-wrap items-center gap-2 p-0 text-left text-sm font-medium text-foreground-muted hover:bg-transparent hover:text-foreground"
              onClick={() => {
                setHasOpenedDetails(true);
                setMode("details");
              }}
              type="button"
              variant="ghost"
            >
              <Icon name="Edit" size={15} />
              Enter event details manually
            </ActionButton>
            <p className="m-0 mt-1.5 text-sm leading-relaxed text-foreground-muted/80">
              Add a brief afterwards whenever you have one.
            </p>
          </div>
        </div>
        {hasOpenedDetails ? (
          <div hidden={mode !== "details"}>
            <CreateEventForm
              onCancel={() => setMode("brief")}
              onCreated={onCreated}
            />
          </div>
        ) : null}
      </div>
    </>
  );

  if (showBreadcrumb) {
    return (
      <EventCatalogShell
        contentClassName={`mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 ${centerInViewport ? "justify-center" : ""}`}
      >
        {content}
      </EventCatalogShell>
    );
  }

  return (
    <div
      className={`mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6 ${centerInViewport ? "min-h-dvh justify-center" : ""}`}
    >
      {content}
    </div>
  );
}
