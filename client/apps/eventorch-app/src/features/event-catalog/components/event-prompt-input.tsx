"use client";

import {
  useBriefAttempt,
  useSubmitBriefMutation,
} from "@/features/concept/hooks/use-planning";
import { useCreateEventMutation } from "@/features/event-workspace/hooks/use-planner-event";
import type { PlanGenerationPhase } from "@eventorch/api/contracts/plan-generation";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface EventPromptInputProperties {
  readonly existingEventId?: string;
  readonly onPhaseChange?: (phase: PlanGenerationPhase | null) => void;
  readonly onCreated?: (eventSlug: string) => void;
  readonly onCancel?: () => void;
}

export function EventPromptInput({
  existingEventId,
  onPhaseChange,
  onCreated,
  onCancel,
}: EventPromptInputProperties = {}) {
  const router = useRouter();
  const submitBrief = useSubmitBriefMutation();
  const createEvent = useCreateEventMutation();
  const [brief, setBrief] = useState("");
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    file: File;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [createdDraft, setCreatedDraft] = useState<string | null>(null);
  const [submittedAttemptId, setSubmittedAttemptId] = useState<string | null>(
    null,
  );

  const attemptQuery = useBriefAttempt(
    existingEventId ?? createdDraft ?? undefined,
  );
  const finishedAttempt = useRef<string | null>(null);
  useEffect(() => {
    const attempt = attemptQuery.data;
    if (
      !attempt ||
      !submittedAttemptId ||
      attempt.id !== submittedAttemptId ||
      attempt.active ||
      finishedAttempt.current === attempt.id
    )
      return;
    finishedAttempt.current = attempt.id;
    if (attempt.status === "READY_FOR_REVIEW") {
      setIsGenerating(false);
      setBrief("");
      setUploadedFile(null);
      uploadKey.current = null;
      onPhaseChange?.("done");
      if (onCreated) onCreated(attempt.eventSlug);
      else if (!existingEventId)
        router.push(`/events/${attempt.eventSlug}/overview`);
    } else {
      setError(
        attempt.message ?? "Your source is saved. Open the draft to continue.",
      );
      setIsGenerating(false);
      onPhaseChange?.(null);
    }
  }, [
    attemptQuery.data,
    existingEventId,
    onCreated,
    onPhaseChange,
    router,
    submittedAttemptId,
  ]);
  useEffect(() => {
    if (!submittedAttemptId || !attemptQuery.isError) return;
    setError(
      "Your source may still be processing. Open the draft to check its progress.",
    );
    setIsGenerating(false);
    onPhaseChange?.(null);
  }, [attemptQuery.isError, onPhaseChange, submittedAttemptId]);

  const combinedBrief = brief;
  const uploadKey = useRef<string | null>(null);

  const reportPhase = (phase: PlanGenerationPhase | null) => {
    onPhaseChange?.(phase);
  };

  const handleGenerate = async () => {
    if (
      (!uploadedFile && !combinedBrief.trim()) ||
      isGenerating ||
      createdDraft
    )
      return;
    setError(null);
    setIsGenerating(true);
    setSubmittedAttemptId(null);

    let eventId: string | null = null;
    try {
      if (existingEventId) {
        eventId = existingEventId;
      } else {
        reportPhase("creating-event");
        const event = await createEvent.mutateAsync({
          // Neutral placeholder — the brief renames it. The createdFromBrief
          // flag tells the backend that the first ingest supplies event identity.
          name: "New event",
          eventType: "CORPORATE_EVENT",
          createdFromBrief: true,
        });
        eventId = event.id;
        setCreatedDraft(event.id);
      }

      reportPhase("analyzing");
      const attempt = await submitBrief.mutateAsync({
        eventId,
        rawText: combinedBrief.trim(),
        key: (uploadKey.current ??= crypto.randomUUID()),
        file: uploadedFile?.file,
      });
      setSubmittedAttemptId(attempt.id);
    } catch (e) {
      setError(
        eventId && !existingEventId
          ? `The event draft was saved, but its brief could not be processed. ${e instanceof Error ? e.message : "Try opening the draft to continue."}`
          : e instanceof Error
            ? e.message
            : existingEventId
              ? "The brief could not be submitted. Try again."
              : "The event could not be created. Try again.",
      );
      setIsGenerating(false);
      reportPhase(null);
    }
  };

  const handleBriefChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setError(null);
    uploadKey.current = null;
    setBrief(e.target.value);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["txt", "doc", "docx", "ppt", "pptx", "pdf"].includes(extension)) {
      setError(
        "Only .txt, .doc, .docx, .ppt, .pptx, and .pdf files are supported.",
      );
      return;
    }
    if (file.size > 45 * 1024 * 1024) {
      setError("File exceeds the 45MB limit.");
      return;
    }

    setError(null);
    uploadKey.current = null;
    setUploadedFile({ name: file.name, file });
  };

  return (
    <div className="space-y-3">
      <FormControl
        data-tour="event-prompt"
        className="overflow-hidden rounded-xl border border-border bg-surface transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary"
      >
        <FormControlLabel className="sr-only" htmlFor="brief-description">
          Event brief
        </FormControlLabel>
        <TextAreaInput
          id="brief-description"
          className="block min-h-40 w-full resize-y rounded-none border-0 bg-transparent px-4 pt-2 text-sm leading-relaxed text-foreground placeholder:text-foreground-muted focus-visible:border-0 focus-visible:bg-transparent focus-visible:ring-0"
          disabled={isGenerating || Boolean(createdDraft)}
          onChange={handleBriefChange}
          placeholder="Describe your event — type, date, venue, attendees, budget, agenda, team..."
          maxLength={150000}
          rows={6}
          aria-describedby={
            error ? "brief-input-hint brief-input-error" : "brief-input-hint"
          }
          aria-invalid={Boolean(error) || undefined}
          required
          value={brief}
        />
        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <ActionButton
              ariaLabel="Upload a brief file"
              className="gap-1.5 px-2 py-1 text-xs font-medium text-foreground-muted hover:bg-surface-subtle hover:text-foreground"
              isDisabled={isGenerating || Boolean(createdDraft)}
              isLeftIconVisible
              icon={<Icon name="DocumentUpload" size={15} />}
              onClick={() =>
                document.getElementById("brief-file-input")?.click()
              }
              size="sm"
              type="button"
              variant="ghost"
            >
              Upload brief
            </ActionButton>
            <input
              accept=".txt,.doc,.docx,.ppt,.pptx,.pdf"
              className="hidden"
              id="brief-file-input"
              onChange={handleFile}
              type="file"
            />
            {uploadedFile ? (
              <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-primary-subtle px-2 py-0.5 text-xs font-light text-primary">
                <Icon name="DocumentText" size={12} />
                <span className="truncate">{uploadedFile.name}</span>
                <ActionButton
                  ariaLabel="Remove uploaded brief"
                  className="ml-0.5 size-4 p-0 text-primary/60 hover:text-danger"
                  isDisabled={isGenerating || Boolean(createdDraft)}
                  onClick={() => {
                    setUploadedFile(null);
                    setError(null);
                  }}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Icon name="CloseCircle" size={12} />
                </ActionButton>
              </span>
            ) : null}
          </div>
          <ActionButton
            ariaLabel={
              isGenerating
                ? existingEventId
                  ? "Analyzing updated brief"
                  : "Creating event from brief"
                : existingEventId
                  ? "Analyze updated brief"
                  : "Create event from brief"
            }
            className="gap-1.5 px-3.5"
            isDisabled={
              (!uploadedFile && !combinedBrief.trim()) ||
              isGenerating ||
              Boolean(createdDraft)
            }
            isLoading={isGenerating}
            isLeftIconVisible
            icon={<Icon name="ArrowRight2" size={15} />}
            onClick={() => void handleGenerate()}
            size="sm"
            type="button"
            variant="primary"
          >
            {isGenerating
              ? existingEventId
                ? "Analyzing…"
                : "Creating…"
              : existingEventId
                ? "Analyze brief"
                : "Create event"}
          </ActionButton>
        </div>
        {error ? (
          <InlineNotice
            className="rounded-none border-x-0 border-b-0"
            title={
              createdDraft
                ? "Your event draft is saved"
                : existingEventId
                  ? "Could not submit the brief"
                  : "Could not create the event"
            }
            tone="danger"
          >
            <p className="m-0" id="brief-input-error">
              {error}
            </p>
            {createdDraft ? (
              <ActionButton
                type="button"
                className="mt-3"
                href={`/events/${createdDraft}/concept/brief`}
                icon={<Icon name="ArrowRight2" size={15} />}
                isLeftIconVisible
                size="sm"
                variant="outline"
              >
                Open event draft to continue
              </ActionButton>
            ) : null}
          </InlineNotice>
        ) : null}
      </FormControl>
      <p
        id="brief-input-hint"
        className="flex items-center gap-1.5 text-xs text-foreground-muted"
      >
        <Icon name="Info" size={13} />
        Eventorch analyzes the brief and prepares a Brief Understanding your
        whole team can review. Press Enter to add a new line.
      </p>
      {onCancel ? (
        <div className="flex justify-end">
          <ActionButton
            disabled={isGenerating}
            onClick={onCancel}
            size="sm"
            type="button"
            variant="outline"
          >
            Cancel
          </ActionButton>
        </div>
      ) : null}
    </div>
  );
}
