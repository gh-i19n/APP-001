"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useCreateEventMutation } from "../hooks/use-planner-event";
import { useProposePlanMutation } from "../hooks/use-plan-engine";
import { readBriefFile } from "../lib/brief-file-reader";

interface EventPromptInputProperties {
  readonly onGeneratingChange?: (isGenerating: boolean) => void;
}

export function EventPromptInput({
  onGeneratingChange,
}: EventPromptInputProperties) {
  const router = useRouter();
  const createEvent = useCreateEventMutation();
  const proposePlan = useProposePlanMutation();
  const [brief, setBrief] = useState("");
  const [uploadedFile, setUploadedFile] = useState<{ name: string; content: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const combinedBrief = uploadedFile
    ? brief.trim()
      ? uploadedFile.content + "\n\n" + brief
      : uploadedFile.content
    : brief;

  const handleGenerate = async () => {
    if (!combinedBrief.trim() || isGenerating) return;
    setError(null);
    setIsGenerating(true);
    onGeneratingChange?.(true);

    try {
      const [event] = await Promise.all([
        createEvent.mutateAsync({
          name: brief.trim().split("\n")[0].slice(0, 100) || uploadedFile?.name.replace(/\.[^.]+$/, "") || "Untitled event",
          eventType: "CORPORATE_EVENT",
        }),
        new Promise((r) => setTimeout(r, 600)),
      ]);
      await Promise.all([
        proposePlan.mutateAsync({
          eventId: event.id,
          data: { brief: combinedBrief.trim() },
        }),
        new Promise((r) => setTimeout(r, 800)),
      ]);
      router.push(`/events/${event.id}/planning`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate plan");
      setIsGenerating(false);
      onGeneratingChange?.(false);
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
    if (!file) return;
    setError(null);
    try {
      setUploadedFile(await readBriefFile(file));
      e.target.value = "";
    } catch (readError) {
      setUploadedFile(null);
      setError(readError instanceof Error ? readError.message : "Unable to read that brief file.");
      e.target.value = "";
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted/30 shadow-sm transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
      <textarea
        ref={textareaRef}
        className="block max-h-48 w-full resize-none bg-transparent px-4 pt-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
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
            disabled={isGenerating}
            onClick={() => document.getElementById("brief-file-input")?.click()}
            size="sm"
            variant="ghost"
          >
            <Icon name="Upload" size={16} />
          </Button>
          <input
            accept=".txt,.md,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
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
            {isGenerating ? "Generating..." : "Shift+Enter for new line"}
          </span>
        </div>
        <Button
          className="size-8 rounded-lg p-0"
          disabled={!combinedBrief.trim() || isGenerating}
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
