"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Label } from "@eventorch/ui/components/label";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  useExtractBriefFileMutation,
  useSubmitBriefMutation,
} from "../../hooks/use-corporate-plan";
import { useCreateEventMutation } from "../../hooks/use-planner-event";
import type { PlanGenerationPhase } from "../../types/plan-generation";

interface EventPromptInputProperties {
  readonly onPhaseChange?: (phase: PlanGenerationPhase | null) => void;
  readonly onCreated?: (eventSlug: string) => void;
  readonly initialValue?: string;
}

export function EventPromptInput({
  onPhaseChange,
  onCreated,
  initialValue,
}: EventPromptInputProperties = {}) {
  const router = useRouter();
  const submitBrief = useSubmitBriefMutation();
  const createEvent = useCreateEventMutation();
  const extractBriefFile = useExtractBriefFileMutation();
  const [brief, setBrief] = useState(initialValue ?? "");
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    content: string;
    file: File;
  } | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [createdDraft, setCreatedDraft] = useState<string | null>(null);

  const combinedBrief = uploadedFile
    ? brief.trim()
      ? uploadedFile.content + "\n\n" + brief
      : uploadedFile.content
    : brief;

  const reportPhase = (phase: PlanGenerationPhase | null) => {
    onPhaseChange?.(phase);
  };

  const handleGenerate = async () => {
    if (!combinedBrief.trim() || isGenerating || isReadingFile || createdDraft)
      return;
    setError(null);
    setIsGenerating(true);

    let eventId: string | null = null;
    try {
      reportPhase("creating-event");
      const event = await createEvent.mutateAsync({
        // Neutral placeholder \u2014 the brief renames it. The createdFromBrief
        // flag (not the name string) tells the backend this event's identity
        // derives from the brief, so the first ingest fills rather than
        // conflicts.
        name: "New event",
        eventType: "CORPORATE_EVENT",
        createdFromBrief: true,
      });
      eventId = event.id;
      setCreatedDraft(event.slug ?? event.id);

      reportPhase("analyzing");
      const ingestion = await submitBrief.mutateAsync({
        eventId: event.id,
        rawText: combinedBrief.trim(),
        source: uploadedFile ? "UPLOADED" : "PASTED",
        file: uploadedFile?.file,
      });

      reportPhase("done");
      const target = ingestion.eventSlug || event.slug || event.id;
      if (onCreated) onCreated(target);
      else router.push(`/events/${target}/overview`);
    } catch (e) {
      setError(
        eventId
          ? `The event draft was saved, but its brief could not be processed. ${e instanceof Error ? e.message : "Try opening the draft to continue."}`
          : e instanceof Error
            ? e.message
            : "The event could not be created. Try again.",
      );
      setIsGenerating(false);
      reportPhase(null);
    }
  };

  const handleBriefChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setError(null);
    setBrief(e.target.value);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    if (file.size > 50 * 1024 * 1024) {
      setError("File exceeds the 50MB limit.");
      return;
    }

    setError(null);
    setIsReadingFile(true);
    try {
      if (extension === "txt") {
        const content = await file.text();
        setUploadedFile({ name: file.name, content, file });
      } else {
        const extracted = await extractBriefFile.mutateAsync(file);
        setUploadedFile({ name: file.name, content: extracted.text, file });
      }
    } catch (readError) {
      setError(
        readError instanceof Error
          ? readError.message
          : "Could not read the uploaded file.",
      );
    } finally {
      setIsReadingFile(false);
    }
  };

  return (
    <div className="space-y-3">
      <div
        data-tour="event-prompt"
        className="overflow-hidden rounded-xl border border-border bg-surface  transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary"
      >
        <Label className="sr-only" htmlFor="brief-description">
          Event brief
        </Label>
        <Textarea
          id="brief-description"
          className="block min-h-40 w-full resize-y rounded-none border-0 bg-transparent px-4 pt-2 text-sm leading-relaxed text-foreground placeholder:text-foreground-muted focus-visible:border-0 focus-visible:bg-transparent focus-visible:ring-0"
          disabled={isGenerating || Boolean(createdDraft)}
          onChange={handleBriefChange}
          placeholder="Describe your event — type, date, venue, attendees, budget, agenda, team..."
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
            <MainButton
              ariaLabel="Upload a brief file"
              className="gap-1.5 px-2 py-1 text-xs font-medium text-foreground-muted hover:bg-surface-subtle hover:text-foreground"
              isDisabled={
                isGenerating || isReadingFile || Boolean(createdDraft)
              }
              isLeftIconVisible
              icon={
                <Icon
                  name={isReadingFile ? "MagicStar" : "DocumentUpload"}
                  size={15}
                />
              }
              onClick={() =>
                document.getElementById("brief-file-input")?.click()
              }
              size="sm"
              type="button"
              variant="ghost"
            >
              {isReadingFile ? "Reading brief…" : "Upload brief"}
            </MainButton>
            <input
              accept=".txt,.doc,.docx,.ppt,.pptx,.pdf"
              className="hidden"
              id="brief-file-input"
              onChange={handleFile}
              type="file"
            />
            {uploadedFile ? (
              <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-primary-subtle px-2 py-0.5 text-xs text-primary">
                <Icon name="DocumentText" size={12} />
                <span className="truncate">{uploadedFile.name}</span>
                <MainButton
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
                </MainButton>
              </span>
            ) : null}
          </div>
          <MainButton
            ariaLabel={
              isGenerating
                ? "Creating event from brief"
                : "Create event from brief"
            }
            className="gap-1.5 px-3.5"
            isDisabled={
              !combinedBrief.trim() ||
              isGenerating ||
              isReadingFile ||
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
            {isGenerating ? "Creating…" : "Create event"}
          </MainButton>
        </div>
        {error ? (
          <InlineNotice
            className="rounded-none border-x-0 border-b-0"
            icon={<Icon name="Danger" size={16} />}
            title={
              createdDraft
                ? "Your event draft is saved"
                : "Could not create the event"
            }
            tone="risk"
          >
            <p className="m-0" id="brief-input-error">
              {error}
            </p>
            {createdDraft ? (
              <MainButton
                className="mt-3"
                href={`/events/${createdDraft}/overview`}
                icon={<Icon name="ArrowRight2" size={15} />}
                isLeftIconVisible
                size="sm"
                variant="outline"
              >
                Open event draft to continue
              </MainButton>
            ) : null}
          </InlineNotice>
        ) : null}
      </div>
      <p
        id="brief-input-hint"
        className="flex items-center gap-1.5 text-xs text-foreground-muted"
      >
        <Icon name="InfoCircle" size={13} />
        Eventorch analyzes the brief and prepares a Brief Understanding your
        whole team can review. Press Enter to add a new line.
      </p>
      {isReadingFile ? (
        <p
          aria-live="polite"
          className="m-0 text-xs text-foreground-muted"
          role="status"
        >
          Reading the selected file…
        </p>
      ) : null}
    </div>
  );
}
