"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangeEvent, useState } from "react";
import {
  useClassifyBriefMutation,
  useCreateBriefMutation,
  useExtractBriefFileMutation,
  useGeneratePlanMutation,
  useNormalizeBriefMutation,
  useRunExtractionMutation,
} from "../../hooks/use-corporate-plan";
import { useCreateEventMutation, useDeleteEventMutation } from "../../hooks/use-planner-event";

type IntakePhase =
  | "idle"
  | "reading"
  | "creating-event"
  | "saving-brief"
  | "extracting"
  | "classifying"
  | "normalizing"
  | "generating";

const steps: ReadonlyArray<{
  readonly phase: IntakePhase;
  readonly label: string;
}> = [
  { phase: "creating-event", label: "Create event shell" },
  { phase: "saving-brief", label: "Save professional brief" },
  { phase: "extracting", label: "Extract planning facts" },
  { phase: "classifying", label: "Classify event type" },
  { phase: "normalizing", label: "Normalize planning fields" },
  { phase: "generating", label: "Generate planning snapshot" },
];

function phaseIndex(phase: IntakePhase) {
  return steps.findIndex((step) => step.phase === phase);
}

export function ExternalBriefPage() {
  const router = useRouter();
  const createEvent = useCreateEventMutation();
  const deleteEvent = useDeleteEventMutation();
  const createBrief = useCreateBriefMutation();
  const extractBriefFile = useExtractBriefFileMutation();
  const runExtraction = useRunExtractionMutation();
  const classify = useClassifyBriefMutation();
  const normalize = useNormalizeBriefMutation();
  const generatePlan = useGeneratePlanMutation();
  const [brief, setBrief] = useState("");
  const [uploadedFile, setUploadedFile] = useState<{
    readonly name: string;
    readonly content: string;
  } | null>(null);
  const [phase, setPhase] = useState<IntakePhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const isBusy = phase !== "idle";
  const combinedBrief = uploadedFile
    ? brief.trim()
      ? `${uploadedFile.content}\n\n${brief}`
      : uploadedFile.content
    : brief;

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setPhase("reading");
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (extension === "txt") {
        setUploadedFile({ name: file.name, content: await file.text() });
      } else {
        const extracted = await extractBriefFile.mutateAsync(file);
        setUploadedFile({ name: file.name, content: extracted.text });
      }
    } catch (fileError) {
      setError(
        fileError instanceof Error
          ? fileError.message
          : "Could not read the uploaded brief.",
      );
    } finally {
      setPhase("idle");
    }
  };

  const generate = async () => {
    if (!combinedBrief.trim() || isBusy) return;

    setError(null);
    let createdEventId: string | null = null;
    try {
      setPhase("creating-event");
      const event = await createEvent.mutateAsync({
        name: "Planning brief intake",
        eventType: "CORPORATE_EVENT",
      });
      createdEventId = event.id;

      setPhase("saving-brief");
      const createdBrief = await createBrief.mutateAsync({
        rawText: combinedBrief.trim(),
        sourceType: uploadedFile ? "UPLOADED" : "PASTED",
        eventId: event.id,
      });

      setPhase("extracting");
      await runExtraction.mutateAsync(createdBrief.id);

      setPhase("classifying");
      const classification = await classify.mutateAsync(createdBrief.id);
      if (!classification.isCorporateEvent) {
        await deleteEvent.mutateAsync(event.id).catch(() => {});
        setError(
          classification.rejectionMessage ??
            "This brief was not classified as a corporate event.",
        );
        setPhase("idle");
        return;
      }

      setPhase("normalizing");
      await normalize.mutateAsync(createdBrief.id);

      setPhase("generating");
      await generatePlan.mutateAsync(classification.planId ?? createdBrief.id);
      router.push(`/events/${event.id}/planning`);
    } catch (generationError) {
      if (createdEventId) await deleteEvent.mutateAsync(createdEventId).catch(() => {});
      setError(
        generationError instanceof Error
          ? generationError.message
          : "Failed to generate the planning workspace.",
      );
      setPhase("idle");
    }
  };

  return (
    <main className="min-h-dvh bg-paper p-[22px]">
      <div className="grid gap-8 max-w-[1180px] mx-auto min-h-[calc(100dvh-44px)]">
        <header className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5">
            <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
              e
            </span>
            <span className="font-serif text-[19px] italic font-medium tracking-[-0.015em] text-ink">
              Event
              <span className="text-accent not-italic font-normal">orch</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-transparent border-transparent text-ink hover:text-ink"
              href="/login"
            >
              Sign in
            </Link>
            <Link
              className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-ink border-ink text-paper hover:bg-ink-2 hover:border-ink-2 transition-[background,border-color,transform] duration-160"
              href="/events"
            >
              Open workspace
            </Link>
          </div>
        </header>

        <section className="grid grid-cols-[minmax(0,0.92fr)_minmax(360px,1.08fr)] gap-11 items-center">
          <div>
            <div className="text-accent text-[11px] font-semibold uppercase tracking-[0.16em] mb-3.5">
              Professional brief intake
            </div>
            <h1 className="font-serif text-[clamp(44px,7vw,84px)] font-normal tracking-[-0.025em] leading-[0.96] text-ink text-balance m-0">
              Turn the event brief into an{" "}
              <em className="text-accent italic">operating plan</em>.
            </h1>
            <p className="font-serif text-[21px] leading-[1.55] text-ink-3 mt-[22px] max-w-[600px]">
              Upload or paste the client brief. Eventorch creates the event,
              extracts planning facts, classifies the event, normalizes the
              brief, and opens the generated planning workspace.
            </p>
            <div className="grid grid-cols-3 gap-[18px] py-5 border-t border-b border-rule mt-9">
              <span>
                <span className="block font-serif text-[26px] leading-[1] text-ink">
                  01
                </span>
                <span className="block text-[11px] uppercase tracking-[0.12em] text-ink-4 mt-1.5">
                  Capture
                </span>
              </span>
              <span>
                <span className="block font-serif text-[26px] leading-[1] text-ink">
                  02
                </span>
                <span className="block text-[11px] uppercase tracking-[0.12em] text-ink-4 mt-1.5">
                  Extract
                </span>
              </span>
              <span>
                <span className="block font-serif text-[26px] leading-[1] text-ink">
                  03
                </span>
                <span className="block text-[11px] uppercase tracking-[0.12em] text-ink-4 mt-1.5">
                  Plan
                </span>
              </span>
            </div>
          </div>

          <div className="bg-eo-card border border-rule rounded-lg overflow-hidden shadow-sh-2">
            {isBusy ? (
              <div className="grid place-items-center min-h-[380px] p-[42px] text-center">
                <div className="grid place-items-center w-[42px] h-[42px] rounded-lg bg-accent-tint text-accent">
                  <Icon name="LucideSparkles" size={22} />
                </div>
                <h2 className="font-serif text-[30px] font-medium text-ink mt-[18px] mb-1.5">
                  {phase === "reading"
                    ? "Reading brief"
                    : "Generating workspace"}
                </h2>
                <p className="text-ink-4 text-[13.5px] m-0">
                  The server is building the planning snapshot from the
                  submitted brief.
                </p>
                <div className="grid gap-2.5 mt-6 max-w-[380px] w-full">
                  {steps.map((step, index) => {
                    const currentIndex = phaseIndex(phase);
                    let stepClass =
                      "flex items-center gap-2.5 text-[13px] text-ink-5 text-left";
                    let dotClass =
                      "flex-shrink-0 w-[17px] h-[17px] rounded-full border-2 border-rule-2 grid place-items-center";
                    if (index < currentIndex) {
                      stepClass =
                        "flex items-center gap-2.5 text-[13px] text-ink-2 text-left";
                      dotClass =
                        "flex-shrink-0 w-[17px] h-[17px] rounded-full bg-ok border-ok text-paper grid place-items-center";
                    } else if (index === currentIndex) {
                      stepClass =
                        "flex items-center gap-2.5 text-[13px] text-ink text-left";
                      dotClass =
                        "flex-shrink-0 w-[17px] h-[17px] rounded-full border-2 border-accent grid place-items-center";
                    }

                    return (
                      <div className={stepClass} key={step.phase}>
                        <span className={dotClass}>
                          {index < currentIndex ? (
                            <span className="text-[10px] leading-[14px]">
                              ✓
                            </span>
                          ) : index === currentIndex ? (
                            <span className="w-[6px] h-[6px] rounded-full bg-accent mt-1" />
                          ) : null}
                        </span>
                        <span>{step.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <div className="p-6 border-b border-rule">
                  <div className="grid place-items-center w-[42px] h-[42px] rounded-lg bg-accent-tint text-accent">
                    <Icon name="Upload" size={22} />
                  </div>
                  <h2 className="font-serif text-[28px] font-medium text-ink mt-2.5 mb-2">
                    Upload the brief
                  </h2>
                  <p className="text-ink-4 text-[13.5px] leading-[1.55] m-0">
                    Use a document or paste the brief text. The next screen is
                    the generated planning dashboard for the real event record.
                  </p>
                </div>
                <div className="grid gap-[18px] p-6">
                  <label
                    className="grid place-items-center min-h-[168px] p-[22px] rounded-lg bg-paper border border-dashed border-rule-2 text-center cursor-pointer"
                    htmlFor="brief-file-input"
                  >
                    <Icon name="UploadCloud" size={26} />
                    <strong className="block font-serif text-[19px] font-medium text-ink mt-3">
                      Choose a brief document
                    </strong>
                    <span className="block text-ink-4 text-[12.5px] mt-1.5">
                      PDF, PowerPoint, Word, or plain text files.
                    </span>
                  </label>
                  <input
                    accept=".pdf,.txt,.doc,.docx,.ppt,.pptx"
                    className="hidden"
                    id="brief-file-input"
                    onChange={handleFile}
                    type="file"
                  />
                  {uploadedFile ? (
                    <div className="inline-flex items-center gap-1.5 px-2 py-1.25 rounded-[5px] bg-accent-tint border border-transparent text-accent-ink text-[12px] min-w-0">
                      <Icon name="FileText" size={13} />
                      <span className="overflow-hidden text-ellipsis whitespace-nowrap">
                        {uploadedFile.name}
                      </span>
                      <button
                        aria-label="Remove uploaded brief"
                        className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-transparent border-transparent text-accent-ink hover:text-risk transition-[background,border-color,transform] duration-160"
                        onClick={() => setUploadedFile(null)}
                        type="button"
                      >
                        <Icon name="X" size={12} />
                      </button>
                    </div>
                  ) : null}
                  <textarea
                    className="w-full min-h-[168px] p-3.5 rounded-lg bg-paper border border-rule text-ink resize-y placeholder:text-ink-5"
                    onChange={(event) => setBrief(event.target.value)}
                    placeholder="Paste the professional event brief here..."
                    value={brief}
                  />
                  {error ? (
                    <p className="p-2.5 px-3 rounded-md bg-risk-tint border border-risk/26 text-risk text-[12.5px]">
                      {error}
                    </p>
                  ) : null}
                  <div className="flex items-center justify-between gap-2.5">
                    <span className="text-ink-4 text-[12px]">
                      The submitted brief is stored on the event record.
                    </span>
                    <button
                      className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-accent border-accent text-paper hover:bg-accent-2 hover:border-accent-2 transition-[background,border-color,transform] duration-160"
                      disabled={!combinedBrief.trim()}
                      onClick={generate}
                      type="button"
                    >
                      Generate plan
                      <Icon name="ChevronRight" size={14} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
