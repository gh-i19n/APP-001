"use client";

import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useRef, useState } from "react";
import {
  useExtractBriefFileMutation,
  useSubmitBriefMutation,
} from "../../hooks/use-corporate-plan";
import { feedback } from "@/lib/tools/feedback";

interface BriefEngineProps {
  readonly eventId: string;
  readonly onSuccess?: () => void;
  readonly onCancel?: () => void;
  readonly onProcessingChange?: (processing: boolean) => void;
}

export function BriefEngine({
  eventId,
  onSuccess,
  onCancel,
  onProcessingChange,
}: BriefEngineProps) {
  const submitBrief = useSubmitBriefMutation(eventId);
  const extractBriefFile = useExtractBriefFileMutation();
  const [brief, setBrief] = useState("");
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    content: string;
    file: File;
  } | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const combinedBrief = uploadedFile
    ? brief.trim()
      ? uploadedFile.content + "\n\n" + brief
      : uploadedFile.content
    : brief;

  const isSubmitting = submitBrief.isPending;

  const handleSubmit = () => {
    if (!combinedBrief.trim() || isSubmitting || isReadingFile) return;
    onProcessingChange?.(true);
    submitBrief.mutate(
      {
        eventId,
        rawText: combinedBrief.trim(),
        source: uploadedFile ? "UPLOADED" : "PASTED",
        file: uploadedFile?.file,
      },
      {
        onSuccess: () => {
          onProcessingChange?.(false);
          setBrief("");
          setUploadedFile(null);
          onSuccess?.();
        },
        onError: (err) => {
          onProcessingChange?.(false);
          feedback.error(err, "Unable to process the event brief.");
        },
      },
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["txt", "doc", "docx", "ppt", "pptx", "pdf"].includes(extension)) {
      feedback.errorMessage(
        "Unsupported file type",
        "Only .txt, .doc, .docx, .ppt, .pptx, and .pdf files are supported.",
      );
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      feedback.errorMessage("File too large", "The 50MB limit was exceeded.");
      return;
    }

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
      feedback.error(readError, "Could not read the uploaded file.");
    } finally {
      setIsReadingFile(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-lg border border-border bg-surface transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
        <Textarea
          ref={textareaRef}
          className="block max-h-48 w-full resize-none border-0 bg-transparent px-4 pt-4 text-sm text-foreground placeholder:text-foreground-muted focus:outline-none focus-visible:ring-0"
          disabled={isSubmitting}
          onChange={(e) => setBrief(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe your event — type, date, venue, attendees, budget, agenda, team..."
          rows={8}
          value={brief}
        />
        <div className="flex items-center justify-between border-t border-border px-4 py-2">
          <div className="flex items-center gap-2">
              <MainButton
              className="size-7 p-0 text-foreground-muted hover:bg-surface-subtle hover:text-foreground"
              disabled={isSubmitting || isReadingFile}
              onClick={() =>
                document.getElementById("brief-engine-file-input")?.click()
              }
              size="icon"
              type="button"
              variant="ghost"
            >
              <Icon
                name={isReadingFile ? "MagicStar" : "DocumentUpload"}
                size={15}
              />
              </MainButton>
            <input
              accept=".txt,.doc,.docx,.ppt,.pptx,.pdf"
              className="hidden"
              id="brief-engine-file-input"
              onChange={handleFile}
              type="file"
            />
            {uploadedFile ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-primary-subtle px-2 py-0.5 text-xs text-primary">
                <Icon name="DocumentText" size={12} />
                {uploadedFile.name}
                <MainButton
                  aria-label="Remove uploaded brief"
                  className="ml-0.5 size-4 p-0 text-primary/60 hover:text-danger"
                  onClick={() => setUploadedFile(null)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  &times;
                </MainButton>
              </span>
            ) : null}
            <span className="text-xs text-foreground-muted">
              {isSubmitting
                ? "Generating\u2026"
                : isReadingFile
                  ? "Reading file\u2026"
                  : "Shift+Enter for new line"}
            </span>
          </div>
          <MainButton
            className="size-7 p-0"
            disabled={!combinedBrief.trim() || isSubmitting || isReadingFile}
            onClick={handleSubmit}
            size="icon"
            type="button"
            variant="primary"
          >
            <Icon name="ArrowRight2" size={15} />
          </MainButton>
        </div>
      </div>
      {onCancel ? (
        <div className="flex justify-end">
          <MainButton
            disabled={isSubmitting}
            onClick={onCancel}
            size="sm"
            type="button"
            variant="outline"
          >
            Cancel
          </MainButton>
        </div>
      ) : null}
    </div>
  );
}
