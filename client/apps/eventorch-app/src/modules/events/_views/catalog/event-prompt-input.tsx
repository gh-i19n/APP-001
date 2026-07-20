"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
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
    <div
      data-tour="event-prompt"
      className="overflow-hidden rounded-lg border border-rule bg-eo-card transition-colors focus-within:border-accent focus-within:ring-1 focus-within:ring-accent"
    >
      <textarea
        ref={textareaRef}
        className="block max-h-48 w-full resize-none bg-transparent px-4 pt-4 text-sm text-ink placeholder:text-ink-5 focus:outline-none"
        disabled={isGenerating}
        onChange={handleBriefChange}
        onKeyDown={handleKeyDown}
        placeholder="Describe your event \u2014 type, date, venue, attendees, budget, agenda, team..."
        rows={1}
        value={brief}
      />
      <div className="flex items-center justify-between border-t border-rule px-4 py-2">
        <div className="flex items-center gap-2">
          <Button
            className="size-7 p-0 text-ink-4 hover:bg-paper-2 hover:text-ink"
            disabled={isGenerating || isReadingFile}
            onClick={() => document.getElementById("brief-file-input")?.click()}
            size="icon"
            type="button"
            variant="ghost"
          >
            <Icon
              name={isReadingFile ? "LucideSparkles" : "Upload"}
              size={15}
            />
          </Button>
          <input
            accept=".txt,.doc,.docx,.ppt,.pptx,.pdf"
            className="hidden"
            id="brief-file-input"
            onChange={handleFile}
            type="file"
          />
          {uploadedFile ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-accent-tint px-2 py-0.5 text-xs text-accent-ink">
              <Icon name="FileText" size={12} />
              {uploadedFile.name}
              <Button
                aria-label="Remove uploaded brief"
                className="ml-0.5 size-4 p-0 text-accent-ink/60 hover:text-risk"
                onClick={() => setUploadedFile(null)}
                size="icon"
                type="button"
                variant="ghost"
              >
                &times;
              </Button>
            </span>
          ) : null}
          <span className="text-xs text-ink-4">
            {isGenerating
              ? "Generating \u2026"
              : isReadingFile
                ? "Reading file \u2026"
                : "Shift+Enter for new line"}
          </span>
        </div>
        <Button
          className="size-7 p-0"
          disabled={!combinedBrief.trim() || isGenerating || isReadingFile}
          onClick={handleGenerate}
          size="icon"
          type="button"
          variant="primary"
        >
          <Icon name="ChevronRight" size={15} />
        </Button>
      </div>
      {error ? (
        <p className="border-t border-rule px-4 pb-3 pt-2 text-sm text-risk bg-risk-tint/30">
          {error}
        </p>
      ) : null}
    </div>
  );
}
