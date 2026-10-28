"use client";

import { EditorShell } from "@/features/concept/components/editor-shell";
import { useUpdateBigIdeaSection } from "@/features/concept/hooks/use-planning";
import type {
  EventBigIdea,
  EventBigIdeaApplicationGuide,
} from "@eventorch/api/contracts/corporate-planning";
import { cn } from "@eventorch/ui/lib/utils";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

// ─── Shared ──────────────────────────────────────────────────────────────────

// ─── Executive Summary ────────────────────────────────────────────────────────

interface SummaryDraft {
  businessObjective: string;
  singleMindedProposition: string;
  bigIdea: string;
  theme: string;
  tagline: string;
  keyMessage: string;
  rationale: string;
}

/** Edits the proposition, theme, key message, and executive rationale together. */
export function BigIdeaSummaryEditor({
  planId,
  bigIdea,
}: {
  readonly planId: string;
  readonly bigIdea: EventBigIdea;
}) {
  const mutation = useUpdateBigIdeaSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SummaryDraft>({
    businessObjective: "",
    singleMindedProposition: "",
    bigIdea: "",
    theme: "",
    tagline: "",
    keyMessage: "",
    rationale: "",
  });

  function startEditing() {
    setDraft({
      businessObjective: bigIdea.businessObjective ?? "",
      singleMindedProposition: bigIdea.singleMindedProposition ?? "",
      bigIdea: bigIdea.bigIdea ?? "",
      theme: bigIdea.theme ?? "",
      tagline: bigIdea.tagline ?? "",
      keyMessage: bigIdea.keyMessage ?? "",
      rationale: bigIdea.rationale ?? "",
    });
    setEditing(true);
  }

  function handleSave() {
    mutation.mutate(
      {
        businessObjective: draft.businessObjective.trim() || null,
        singleMindedProposition: draft.singleMindedProposition.trim() || null,
        bigIdea: draft.bigIdea.trim() || null,
        theme: draft.theme.trim() || null,
        tagline: draft.tagline.trim() || null,
        keyMessage: draft.keyMessage.trim() || null,
        rationale: draft.rationale.trim() || null,
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  const set =
    (key: keyof SummaryDraft) =>
    (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) =>
      setDraft((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <EditorShell
      label="Summary"
      showControls
      inlineControls
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      editing={editing}
      isPending={mutation.isPending}
      onEdit={startEditing}
      onSave={handleSave}
      onCancel={() => setEditing(false)}
    >
      {editing ? (
        <div className={cn("space-y-3")}>
          <FormControl>
            <FormControlLabel htmlFor="big-idea-business-objective">
              Business Objective
            </FormControlLabel>
            <TextAreaInput
              id="big-idea-business-objective"
              className={cn(
                "min-h-16 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
              )}
              value={draft.businessObjective}
              onChange={set("businessObjective")}
              placeholder="The core business objective…"
            />
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="big-idea-proposition">
              Single-Minded Proposition
            </FormControlLabel>
            <TextAreaInput
              id="big-idea-proposition"
              className={cn(
                "min-h-16 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
              )}
              value={draft.singleMindedProposition}
              onChange={set("singleMindedProposition")}
              placeholder="The strategic proposition…"
            />
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="big-idea-statement">
              The Big Idea
            </FormControlLabel>
            <TextAreaInput
              id="big-idea-statement"
              className={cn(
                "min-h-20 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
              )}
              value={draft.bigIdea}
              onChange={set("bigIdea")}
              placeholder="The central big idea…"
            />
          </FormControl>
          <div className={cn("grid gap-3 sm:grid-cols-2")}>
            <FormControl>
              <FormControlLabel htmlFor="big-idea-theme">
                Theme
              </FormControlLabel>
              <TextInput
                id="big-idea-theme"
                className={cn(
                  "border-border bg-surface-subtle text-sm shadow-none",
                )}
                value={draft.theme}
                onChange={set("theme")}
                placeholder="Event theme"
              />
            </FormControl>
            <FormControl>
              <FormControlLabel htmlFor="big-idea-tagline">
                Tagline
              </FormControlLabel>
              <TextInput
                id="big-idea-tagline"
                className={cn(
                  "border-border bg-surface-subtle text-sm shadow-none",
                )}
                value={draft.tagline}
                onChange={set("tagline")}
                placeholder="Short memorable tagline"
              />
            </FormControl>
            <FormControl className={cn("sm:col-span-2")}>
              <FormControlLabel htmlFor="big-idea-key-message">
                Key Message
              </FormControlLabel>
              <TextInput
                id="big-idea-key-message"
                className={cn(
                  "border-border bg-surface-subtle text-sm shadow-none",
                )}
                value={draft.keyMessage}
                onChange={set("keyMessage")}
                placeholder="The one key message"
              />
            </FormControl>
          </div>
          <FormControl>
            <FormControlLabel htmlFor="big-idea-rationale">
              Rationale
            </FormControlLabel>
            <TextAreaInput
              id="big-idea-rationale"
              className={cn(
                "min-h-20 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
              )}
              value={draft.rationale}
              onChange={set("rationale")}
              placeholder="Why this idea works…"
            />
          </FormControl>
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Strategic Foundation ─────────────────────────────────────────────────────

interface StrategicFoundationDraft {
  businessContext: string;
  strategicPriority: string;
  strategicTension: string;
  audienceInsight: string;
  organizationalRelevance: string;
  distinctiveness: string;
}

/** Edits the business and audience reasoning that supports the proposition. */
export function BigIdeaStrategicFoundationEditor({
  planId,
  bigIdea,
}: {
  readonly planId: string;
  readonly bigIdea: EventBigIdea;
}) {
  const mutation = useUpdateBigIdeaSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StrategicFoundationDraft>({
    businessContext: "",
    strategicPriority: "",
    strategicTension: "",
    audienceInsight: "",
    organizationalRelevance: "",
    distinctiveness: "",
  });

  function startEditing() {
    setDraft({
      businessContext: bigIdea.businessContext ?? "",
      strategicPriority: bigIdea.strategicPriority ?? "",
      strategicTension: bigIdea.strategicTension ?? "",
      audienceInsight: bigIdea.audienceInsight ?? "",
      organizationalRelevance: bigIdea.organizationalRelevance ?? "",
      distinctiveness: bigIdea.distinctiveness ?? "",
    });
    setEditing(true);
  }

  function handleSave() {
    mutation.mutate(
      {
        businessContext: draft.businessContext.trim() || null,
        strategicPriority: draft.strategicPriority.trim() || null,
        strategicTension: draft.strategicTension.trim() || null,
        audienceInsight: draft.audienceInsight.trim() || null,
        organizationalRelevance: draft.organizationalRelevance.trim() || null,
        distinctiveness: draft.distinctiveness.trim() || null,
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  const set =
    (key: keyof StrategicFoundationDraft) =>
    (e: React.ChangeEvent<HTMLTextAreaElement>) =>
      setDraft((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <EditorShell
      label="Strategic foundation"
      showControls
      inlineControls
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      editing={editing}
      isPending={mutation.isPending}
      onEdit={startEditing}
      onSave={handleSave}
      onCancel={() => setEditing(false)}
    >
      {editing ? (
        <div className={cn("space-y-3")}>
          {(
            [
              ["businessContext", "Business Context"],
              ["strategicPriority", "Strategic Priority"],
              ["strategicTension", "Strategic Tension"],
              ["audienceInsight", "Audience Insight"],
              ["organizationalRelevance", "Organisational Relevance"],
              ["distinctiveness", "Distinctiveness"],
            ] as const
          ).map(([key, label]) => (
            <FormControl key={key}>
              <FormControlLabel htmlFor={`big-idea-${key}`}>
                {label}
              </FormControlLabel>
              <TextAreaInput
                id={`big-idea-${key}`}
                className={cn(
                  "min-h-16 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
                )}
                value={draft[key]}
                onChange={set(key)}
                placeholder={label}
              />
            </FormControl>
          ))}
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Audience ─────────────────────────────────────────────────────────────────

interface AudienceDraft {
  primaryAudience: string;
  currentAudienceState: string;
  desiredAudienceState: string;
}

/** Edits the primary audience and intended think-feel-do transformation. */
export function BigIdeaAudienceEditor({
  planId,
  bigIdea,
}: {
  readonly planId: string;
  readonly bigIdea: EventBigIdea;
}) {
  const mutation = useUpdateBigIdeaSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AudienceDraft>({
    primaryAudience: "",
    currentAudienceState: "",
    desiredAudienceState: "",
  });

  function startEditing() {
    setDraft({
      primaryAudience: bigIdea.primaryAudience ?? "",
      currentAudienceState: bigIdea.currentAudienceState ?? "",
      desiredAudienceState: bigIdea.desiredAudienceState ?? "",
    });
    setEditing(true);
  }

  function handleSave() {
    mutation.mutate(
      {
        primaryAudience: draft.primaryAudience.trim() || null,
        currentAudienceState: draft.currentAudienceState.trim() || null,
        desiredAudienceState: draft.desiredAudienceState.trim() || null,
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  const set =
    (key: keyof AudienceDraft) => (e: React.ChangeEvent<HTMLTextAreaElement>) =>
      setDraft((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <EditorShell
      label="Audience"
      showControls
      inlineControls
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      editing={editing}
      isPending={mutation.isPending}
      onEdit={startEditing}
      onSave={handleSave}
      onCancel={() => setEditing(false)}
    >
      {editing ? (
        <div className={cn("space-y-3")}>
          {(
            [
              ["primaryAudience", "Primary Audience"],
              ["currentAudienceState", "Current State"],
              ["desiredAudienceState", "Desired State"],
            ] as const
          ).map(([key, label]) => (
            <FormControl key={key}>
              <FormControlLabel htmlFor={`audience-${key}`}>
                {label}
              </FormControlLabel>
              <TextAreaInput
                id={`audience-${key}`}
                className={cn(
                  "min-h-16 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
                )}
                value={draft[key]}
                onChange={set(key)}
                placeholder={label}
              />
            </FormControl>
          ))}
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Application Guide ────────────────────────────────────────────────────────

type AppGuideDraft = {
  [K in keyof EventBigIdeaApplicationGuide]: string;
};

const APP_GUIDE_FIELDS: readonly [
  keyof EventBigIdeaApplicationGuide,
  string,
][] = [
  ["preEventCommunication", "Pre-event Communication"],
  ["arrivalMoment", "Arrival Moment"],
  ["openingKeynote", "Opening Keynote"],
  ["leadershipContent", "Leadership Content"],
  ["agenda", "Agenda Flow"],
  ["workshops", "Workshops"],
  ["networking", "Networking"],
  ["clientCommitment", "Client Commitment"],
  ["awards", "Awards"],
  ["visualDesign", "Visual Design"],
  ["closingMoment", "Closing Moment"],
  ["postEvent", "Post-event Activation"],
];

/** Edits how the creative direction should appear across event touchpoints. */
export function BigIdeaApplicationGuideEditor({
  planId,
  bigIdea,
}: {
  readonly planId: string;
  readonly bigIdea: EventBigIdea;
}) {
  const mutation = useUpdateBigIdeaSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AppGuideDraft>({
    preEventCommunication: "",
    arrivalMoment: "",
    openingKeynote: "",
    leadershipContent: "",
    agenda: "",
    workshops: "",
    networking: "",
    clientCommitment: "",
    awards: "",
    visualDesign: "",
    closingMoment: "",
    postEvent: "",
  });

  function startEditing() {
    const g = bigIdea.applicationGuide;
    setDraft({
      preEventCommunication: g?.preEventCommunication ?? "",
      arrivalMoment: g?.arrivalMoment ?? "",
      openingKeynote: g?.openingKeynote ?? "",
      leadershipContent: g?.leadershipContent ?? "",
      agenda: g?.agenda ?? "",
      workshops: g?.workshops ?? "",
      networking: g?.networking ?? "",
      clientCommitment: g?.clientCommitment ?? "",
      awards: g?.awards ?? "",
      visualDesign: g?.visualDesign ?? "",
      closingMoment: g?.closingMoment ?? "",
      postEvent: g?.postEvent ?? "",
    });
    setEditing(true);
  }

  function handleSave() {
    const guide: Record<string, string | null> = {};
    APP_GUIDE_FIELDS.forEach(([key]) => {
      guide[key] = draft[key].trim() || null;
    });
    mutation.mutate(
      { applicationGuide: guide },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      label="Application guide"
      showControls
      inlineControls
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      editing={editing}
      isPending={mutation.isPending}
      onEdit={startEditing}
      onSave={handleSave}
      onCancel={() => setEditing(false)}
    >
      {editing ? (
        <div className={cn("space-y-3")}>
          {APP_GUIDE_FIELDS.map(([key, label]) => (
            <FormControl key={key}>
              <FormControlLabel htmlFor={`success-${key}`}>
                {label}
              </FormControlLabel>
              <TextAreaInput
                id={`success-${key}`}
                className={cn(
                  "min-h-16 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
                )}
                value={draft[key]}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, [key]: e.target.value }))
                }
                placeholder={label}
              />
            </FormControl>
          ))}
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Visual Direction ─────────────────────────────────────────────────────────

interface VisualDraft {
  toneOfVoice: string;
  stageDirection: string;
  brandGuardrails: string;
}

/** Edits voice, spatial direction, brand guardrails, and visual vocabulary. */
export function BigIdeaVisualDirectionEditor({
  planId,
  bigIdea,
}: {
  readonly planId: string;
  readonly bigIdea: EventBigIdea;
}) {
  const mutation = useUpdateBigIdeaSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<VisualDraft>({
    toneOfVoice: "",
    stageDirection: "",
    brandGuardrails: "",
  });

  function startEditing() {
    const vd = bigIdea.visualDirection;
    setDraft({
      toneOfVoice: vd?.toneOfVoice ?? "",
      stageDirection: vd?.stageDirection ?? "",
      brandGuardrails: vd?.brandGuardrails ?? "",
    });
    setEditing(true);
  }

  function handleSave() {
    mutation.mutate(
      {
        visualDirection: {
          toneOfVoice: draft.toneOfVoice.trim() || null,
          stageDirection: draft.stageDirection.trim() || null,
          brandGuardrails: draft.brandGuardrails.trim() || null,
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  const set =
    (key: keyof VisualDraft) => (e: React.ChangeEvent<HTMLTextAreaElement>) =>
      setDraft((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <EditorShell
      label="Visual & verbal direction"
      showControls
      inlineControls
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      editing={editing}
      isPending={mutation.isPending}
      onEdit={startEditing}
      onSave={handleSave}
      onCancel={() => setEditing(false)}
    >
      {editing ? (
        <div className={cn("space-y-3")}>
          {(
            [
              ["toneOfVoice", "Tone of Voice"],
              ["stageDirection", "Stage Direction"],
              ["brandGuardrails", "Brand Guardrails"],
            ] as const
          ).map(([key, label]) => (
            <FormControl key={key}>
              <FormControlLabel htmlFor={`application-guide-${key}`}>
                {label}
              </FormControlLabel>
              <TextAreaInput
                id={`application-guide-${key}`}
                className={cn(
                  "min-h-16 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted",
                )}
                value={draft[key]}
                onChange={set(key)}
                placeholder={label}
              />
            </FormControl>
          ))}
        </div>
      ) : null}
    </EditorShell>
  );
}
