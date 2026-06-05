"use client";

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
} from "../../hooks/use-corporate-plan";
import { useCreateEventMutation, useDeleteEventMutation } from "../../hooks/use-planner-event";
import type { PlanGenerationPhase } from "../../types/plan-generation";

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
  const deleteEvent = useDeleteEventMutation();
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

    let createdEventId: string | null = null;
    try {
      reportPhase("creating-event");
      const event = await createEvent.mutateAsync({
        name: "Drafting event\u2026",
        eventType: "CORPORATE_EVENT",
      });
      createdEventId = event.id;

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
        await deleteEvent.mutateAsync(event.id).catch(() => {});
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
      if (createdEventId) await deleteEvent.mutateAsync(createdEventId).catch(() => {});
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
    if (!["txt", "doc", "docx", "ppt", "pptx", "pdf"].includes(extension)) {
      setError("Only .txt, .doc, .docx, .ppt, .pptx, and .pdf files are supported.");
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
    <div className="overflow-hidden rounded-lg border border-rule bg-eo-card transition-colors focus-within:border-accent focus-within:ring-1 focus-within:ring-accent shadow-sh-1">
      <textarea
        ref={textareaRef}
        className="block max-h-48 w-full resize-none bg-transparent px-4 pt-4 text-[13px] text-ink placeholder:text-ink-5 focus:outline-none"
        disabled={isGenerating}
        onChange={autoResize}
        onKeyDown={handleKeyDown}
        placeholder="Describe your event \u2014 type, date, venue, attendees, budget, agenda, team..."
        rows={1}
        value={brief}
      />
      <div className="flex items-center justify-between border-t border-rule px-4 py-2">
        <div className="flex items-center gap-2">
          <button
            className="grid place-items-center size-7 rounded-md text-ink-4 hover:text-ink hover:bg-paper-2 transition-[background,color] duration-160 disabled:opacity-40"
            disabled={isGenerating || isReadingFile}
            onClick={() => document.getElementById("brief-file-input")?.click()}
            type="button"
          >
            <Icon name={isReadingFile ? "LucideSparkles" : "Upload"} size={15} />
          </button>
          <input
            accept=".txt,.doc,.docx,.ppt,.pptx,.pdf"
            className="hidden"
            id="brief-file-input"
            onChange={handleFile}
            type="file"
          />
          {uploadedFile ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-accent-tint px-2 py-0.5 text-[12px] text-accent-ink">
              <Icon name="FileText" size={12} />
              {uploadedFile.name}
              <button
                className="ml-0.5 text-accent-ink/60 hover:text-risk"
                onClick={() => setUploadedFile(null)}
              >
                &times;
              </button>
            </span>
          ) : null}
          <span className="text-[12px] text-ink-4">
            {isGenerating
              ? "Generating \u2026"
              : isReadingFile
                ? "Reading file \u2026"
                : "Shift+Enter for new line"}
          </span>
        </div>
        <button
          className="grid place-items-center size-7 rounded-md bg-accent text-paper hover:bg-accent-2 transition-[background] duration-160 disabled:opacity-40"
          disabled={!combinedBrief.trim() || isGenerating || isReadingFile}
          onClick={handleGenerate}
          type="button"
        >
          <Icon name="ChevronRight" size={15} />
        </button>
      </div>
      {error ? (
        <p className="border-t border-rule px-4 pb-3 pt-2 text-[13px] text-risk bg-risk-tint/30">{error}</p>
      ) : null}
    </div>
  );
}
