"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  useClassifyBriefMutation,
  useCreateBriefMutation,
  useExtractBriefFileMutation,
  useGeneratePlanMutation,
  useNormalizeBriefMutation,
  useRunExtractionMutation,
} from "../hooks/use-corporate-plan";
import { useCreateEventMutation } from "../hooks/use-planner-event";
import type { PlanGenerationPhase } from "../types/plan-generation";

interface EventPromptInputProperties {
  readonly onPhaseChange?: (phase: PlanGenerationPhase | null) => void;
}

export function EventPromptInput({ onPhaseChange }: EventPromptInputProperties = {}) {
  const router = useRouter();
  const createBrief = useCreateBriefMutation();
  const runExtraction = useRunExtractionMutation();
  const classify = useClassifyBriefMutation();
  const normalize = useNormalizeBriefMutation();
  const generatePlan = useGeneratePlanMutation();
  const createEvent = useCreateEventMutation();
  const extractBriefFile = useExtractBriefFileMutation();
  const [brief, setBrief] = useState("");
  const [uploadedFile, setUploadedFile] = useState<{ name: string; content: string } | null>(null);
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

    try {
      reportPhase("creating-event");
      const event = await createEvent.mutateAsync({
        name: "Drafting event…",
        eventType: "CORPORATE_EVENT",
      });

      reportPhase("saving-brief");
      const created = await createBrief.mutateAsync({
        rawText: combinedBrief.trim(),
        sourceType: uploadedFile ? "UPLOADED" : "PASTED",
        eventId: event.id,
      });

      reportPhase("extracting");
      await runExtraction.mutateAsync(created.id);

      reportPhase("classifying");
      const clsResult = await classify.mutateAsync(created.id);

      if (!clsResult.isCorporateEvent) {
        setError(clsResult.rejectionMessage ?? "This brief does not describe a corporate event.");
        setIsGenerating(false);
        reportPhase(null);
        return;
      }

      reportPhase("normalizing");
      await normalize.mutateAsync(created.id);

      reportPhase("generating");
      const planId = clsResult.planId ?? created.id;
      await generatePlan.mutateAsync(planId);

      reportPhase("finalizing");
      reportPhase("done");
      router.push(`/events/${event.id}/planning`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate plan");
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

  const autoResize = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 192) + "px";
    setBrief(e.target.value);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["txt", "doc", "docx"].includes(extension)) {
      setError("Only .txt, .doc, and .docx files are supported.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File exceeds the 10MB limit.");
      return;
    }

    setError(null);
    setIsReadingFile(true);
    try {
      if (extension === "txt") {
        const content = await file.text();
        setUploadedFile({ name: file.name, content });
      } else {
        const extracted = await extractBriefFile.mutateAsync(file);
        setUploadedFile({ name: file.name, content: extracted.text });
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
    <div className="overflow-hidden rounded-xl border border-border bg-muted/30 shadow-sm transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
      <textarea
        ref={textareaRef}
        className="block max-h-48 w-full resize-none bg-transparent px-4 pt-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        disabled={isGenerating}
        onChange={autoResize}
        onKeyDown={handleKeyDown}
        placeholder="Describe your event — type, date, venue, attendees, budget, agenda, team..."
        rows={1}
        value={brief}
      />
      <div className="flex items-center justify-between border-t border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <Button
            className="size-8 rounded-lg p-0"
            disabled={isGenerating || isReadingFile}
            onClick={() => document.getElementById("brief-file-input")?.click()}
            size="sm"
            variant="ghost"
          >
            <Icon name={isReadingFile ? "LucideSparkles" : "Upload"} size={16} />
          </Button>
          <input
            accept=".txt,.doc,.docx"
            className="hidden"
            id="brief-file-input"
            onChange={handleFile}
            type="file"
          />
          {uploadedFile ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs text-foreground">
              <Icon name="FileText" size={12} />
              {uploadedFile.name}
              <button
                className="ml-0.5 text-muted-foreground hover:text-foreground"
                onClick={() => setUploadedFile(null)}
              >
                &times;
              </button>
            </span>
          ) : null}
          <span className="text-xs text-muted-foreground">
            {isGenerating
              ? "Generating…"
              : isReadingFile
                ? "Reading file…"
                : "Shift+Enter for new line"}
          </span>
        </div>
        <Button
          className="size-8 rounded-lg p-0"
          disabled={!combinedBrief.trim() || isGenerating || isReadingFile}
          onClick={handleGenerate}
          size="sm"
        >
          <Icon name="ChevronRight" size={16} />
        </Button>
      </div>
      {error ? (
        <p className="border-t border-border px-4 pb-2 pt-2 text-sm text-danger">{error}</p>
      ) : null}
    </div>
  );
}
