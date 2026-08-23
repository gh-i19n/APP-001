"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  useExtractBriefFileMutation,
  useSubmitBriefMutation,
} from "../../hooks/use-corporate-plan";
import {
  useCreateEventMutation,
  useDeleteEventMutation,
} from "../../hooks/use-planner-event";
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
  const deleteEvent = useDeleteEventMutation();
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const uploadButtonRef = useRef<HTMLButtonElement>(null);
  const generateButtonRef = useRef<HTMLButtonElement>(null);

  const combinedBrief = uploadedFile
    ? brief.trim()
      ? uploadedFile.content + "\n\n" + brief
      : uploadedFile.content
    : brief;

  const reportPhase = (phase: PlanGenerationPhase | null) => {
    onPhaseChange?.(phase);
  };

  const handleGenerate = async () => {
    if (!combinedBrief.trim() || isGenerating) return;
    setError(null);
    setIsGenerating(true);

    let createdEventId: string | null = null;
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
      createdEventId = event.id;

      reportPhase("analyzing");
      const ingestion = await submitBrief.mutateAsync({
        eventId: event.id,
        rawText: combinedBrief.trim(),
        source: uploadedFile ? "UPLOADED" : "PASTED",
        file: uploadedFile?.file,
      });

      reportPhase("generating");
      reportPhase("done");
      if (onCreated) onCreated(ingestion.eventSlug);
      else router.push(`/events/${ingestion.eventSlug}/overview`);
    } catch (e) {
      if (createdEventId)
        await deleteEvent.mutateAsync(createdEventId).catch(() => {});
      setError(
        e instanceof Error
          ? e.message
          : "Failed to create the brief understanding.",
      );
      setIsGenerating(false);
      reportPhase(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
    if (e.key === "Escape") {
      uploadButtonRef.current?.focus();
    }
  };

  const handleBriefChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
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
        className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary"
      >
        <textarea
          ref={textareaRef}
          autoFocus
          id="brief-description"
          className="block min-h-40 w-full resize-y bg-transparent px-4 pt-4 text-sm leading-relaxed text-foreground placeholder:text-foreground-muted focus:outline-none"
          disabled={isGenerating}
          onChange={handleBriefChange}
          onKeyDown={handleKeyDown}
          placeholder="Describe your event — type, date, venue, attendees, budget, agenda, team..."
          rows={6}
          aria-describedby="brief-input-hint"
          value={brief}
        />
        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <MainButton
              ref={uploadButtonRef}
              ariaLabel="Upload a brief file"
              className="gap-1.5 px-2 py-1 text-xs font-medium text-foreground-muted hover:bg-surface-subtle hover:text-foreground"
              isDisabled={isGenerating || isReadingFile}
              isLeftIconVisible
              icon={
                <Icon
                  name={isReadingFile ? "MagicStar" : "DocumentUpload"}
                  size={15}
                />
              }
              onClick={() => document.getElementById("brief-file-input")?.click()}
              size="sm"
              type="button"
              variant="ghost"
            >
              Upload brief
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
                  onClick={() => setUploadedFile(null)}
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
            ref={generateButtonRef}
            ariaLabel="Generate event plan"
            className="gap-1.5 px-3.5"
            isDisabled={!combinedBrief.trim() || isGenerating || isReadingFile}
            isLoading={isGenerating}
            isLeftIconVisible
            icon={<Icon name="ArrowRight2" size={15} />}
            onClick={handleGenerate}
            size="sm"
            type="button"
            variant="primary"
          >
            {isGenerating ? "Generating…" : "Generate plan"}
          </MainButton>
        </div>
        {error ? (
          <p className="border-t border-border bg-danger-subtle/30 px-4 pb-3 pt-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
      <p
        id="brief-input-hint"
        className="flex items-center gap-1.5 text-xs text-foreground-muted"
      >
        <Icon name="InfoCircle" size={13} />
        Eventorch reads the brief into a Brief Understanding your whole team
        can see. Press Enter to generate, Shift+Enter for a new line.
      </p>
    </div>
  );
}