"use client";

import type {
  BriefDraftView,
  BriefFieldEdit,
} from "@eventorch/api/contracts/brief-authoring";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
import { AiSuggestionCard } from "@eventorch/ui/components/ai-suggestion-card";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import {
  ContentPanel,
  ContentPanelBody,
} from "@eventorch/ui/components/content-panel";
import { SelectField } from "@eventorch/ui/components/form-controls";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { PromptComposer } from "@eventorch/ui/components/prompt-composer";
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { briefBuilderService as service } from "../services/brief-builder.service";
import { cleanBriefTitle } from "../utilities/brief-title";
import { BriefDocumentEditor } from "./brief-document-editor";
import { BriefHandoff } from "./brief-handoff";

interface Properties {
  readonly draftId?: string;
  readonly continueToPlanning?: boolean;
  readonly acceptedRevision?: number;
}

export function BriefBuilder({
  draftId,
  continueToPlanning = false,
  acceptedRevision,
}: Properties) {
  const router = useRouter();
  const cache = useQueryClient();
  const handoffsPending = useIsMutating({
    mutationKey: ["brief-builder", "import", draftId],
  });
  const [intent, setIntent] = useState("");
  const [instruction, setInstruction] = useState("");
  const [edits, setEdits] = useState<ReadonlyMap<string, BriefFieldEdit>>(
    new Map(),
  );
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [exporting, setExporting] = useState<string | null>(null);
  const [restoreRevision, setRestoreRevision] = useState("");
  const [confirmation, setConfirmation] = useState<
    "delete" | "new" | "reload" | null
  >(null);
  const createKey = useRef<{
    intent: string;
    manual: boolean;
    key: string;
  } | null>(null);
  const generateKey = useRef<{
    instruction: string;
    revision: number;
    key: string;
  } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const focused = useRef(false);
  const queryKey = ["brief-builder", "draft", draftId] as const;
  const query = useQuery({
    queryKey,
    queryFn: () => service.get(draftId!),
    enabled: Boolean(draftId),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (state) =>
      state.state.data?.attempt?.active ? 1500 : false,
  });
  const draft = query.data;
  const create = useMutation({
    mutationFn: (manual: boolean) => {
      if (
        createKey.current?.intent !== intent ||
        createKey.current.manual !== manual
      )
        createKey.current = { intent, manual, key: crypto.randomUUID() };
      return service.create(intent, manual, createKey.current.key);
    },
    onSuccess: (data) => {
      cache.setQueryData(["brief-builder", "draft", data.id], data);
      router.push(`/brief-builder/${data.id}`);
    },
    onError: (failure) => setError(failure.message),
  });
  const update = useMutation({
    mutationFn: (operation: () => Promise<BriefDraftView>) => operation(),
    onSuccess: (data) => {
      // A confirmed request may be intentionally retried after cancellation or failure.
      generateKey.current = null;
      cache.setQueryData(queryKey, data);
      setEdits(new Map());
      setError(null);
      setStatus(
        data.attempt?.active ? "" : `Revision ${data.revision} is saved.`,
      );
    },
    onError: (failure) => setError(failure.message),
  });
  const remove = useMutation({
    mutationFn: () => service.delete(draftId!),
    onSuccess: () => {
      cache.removeQueries({ queryKey });
      router.replace("/brief-builder");
    },
    onError: (failure) => {
      setConfirmation(null);
      setError(failure.message);
    },
  });
  const active = Boolean(draft?.attempt?.active);
  const busy =
    active ||
    update.isPending ||
    handoffsPending > 0 ||
    draft?.lifecycle === "CONVERTED";
  const unsaved = edits.size > 0;
  useEffect(() => {
    if (draft?.content && !focused.current) {
      focused.current = true;
      title.current?.focus();
    }
  }, [draft?.content]);
  useEffect(() => {
    if (!unsaved) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [unsaved]);

  function edit(change: BriefFieldEdit) {
    setError(null);
    setStatus("");
    setEdits((previous) => {
      const next = new Map(previous);
      const saved = draft?.content?.fields.find(
        (field) => field.key === change.key,
      );
      if (
        saved?.value === change.value &&
        saved.disposition === change.disposition
      )
        next.delete(change.key);
      else next.set(change.key, change);
      return next;
    });
  }
  function generate() {
    if (!draft) return;
    if (
      generateKey.current?.instruction !== instruction ||
      generateKey.current.revision !== draft.revision
    )
      generateKey.current = {
        instruction,
        revision: draft.revision,
        key: crypto.randomUUID(),
      };
    const key = generateKey.current.key;
    update.mutate(() =>
      service.generate(draft.id, draft.revision, instruction, key),
    );
  }
  async function exportBrief(format: "docx" | "pdf" | "txt", copy = false) {
    if (!draft) return;
    setExporting(copy ? "copy" : format);
    setError(null);
    try {
      const blob = await service.export(draft.id, draft.revision, format);
      if (copy) {
        await navigator.clipboard.writeText(await blob.text());
        setStatus("The saved brief was copied.");
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `event-brief-r${draft.revision}.${format}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setStatus(`The ${format.toUpperCase()} download is ready.`);
      }
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The export failed. Your saved brief is unchanged.",
      );
    } finally {
      setExporting(null);
    }
  }
  const workingTitle =
    cleanBriefTitle(
      draft?.content?.fields.find((field) => field.key === "eventName")?.value,
    ) ?? "Draft event brief";
  const failed =
    draft?.attempt &&
    !draft.attempt.active &&
    ["FAILED_RETRYABLE", "FAILED_FINAL", "CANCELLED", "SUPERSEDED"].includes(
      draft.attempt.status,
    );
  const retryingInitialGeneration = Boolean(failed && !draft?.content);
  const attemptStatus = draft?.attempt?.status;
  useEffect(() => {
    if (
      attemptStatus &&
      ["FAILED_RETRYABLE", "FAILED_FINAL", "CANCELLED", "SUPERSEDED"].includes(
        attemptStatus,
      )
    ) {
      generateKey.current = null;
    }
  }, [attemptStatus]);
  const proposal = draft?.attempt?.proposal;
  const changed =
    proposal?.fields.filter(
      (field) =>
        field.value !==
        draft?.content?.fields.find((saved) => saved.key === field.key)?.value,
    ) ?? [];
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link
          href="/brief-builder"
          className="inline-flex items-center gap-2 text-sm font-semibold"
          onClick={(event) => {
            if (unsaved) {
              event.preventDefault();
              setConfirmation("new");
            }
          }}
        >
          <Icon name="DocumentText" size={20} />
          Eventorch{" "}
          <span className="font-normal text-foreground-muted">
            / Brief Builder
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {draftId ? (
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() =>
                unsaved ? setConfirmation("new") : router.push("/brief-builder")
              }
              icon={<Icon name="Plus" size={16} />}
              isLeftIconVisible
            >
              New brief
            </ActionButton>
          ) : null}
          <ActionButton href="/events" size="sm" variant="ghost">
            Open workspace
          </ActionButton>
        </div>
      </header>
      <main
        className={
          draftId
            ? "mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-5 py-8 sm:px-8"
            : "mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-5 pb-20 sm:px-8"
        }
      >
        {!draftId ? (
          <>
            <div className="flex flex-col items-center gap-4 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-surface-subtle">
                <Icon name="LucideSparkles" size={24} />
              </span>
              <h1 className="m-0 text-3xl font-semibold tracking-tight">
                Describe the event you want to create
              </h1>
              <p className="m-0 max-w-xl text-sm leading-relaxed text-foreground-muted">
                Turn an idea into a clear event brief. Start with its kind,
                purpose and audience. Dates, venue and budget can stay
                undecided.
              </p>
            </div>
            <PromptComposer
              label="Describe your event"
              value={intent}
              onChange={(value) => {
                setIntent(value);
                setError(null);
              }}
              onSubmit={() => create.mutate(false)}
              submitLabel="Generate brief"
              pendingLabel="Saving your description…"
              placeholder="I'd like to organize a leadership retreat for 50 department heads…"
              hint="No account required. Your description is sent to the configured AI provider."
              minLength={10}
              isPending={create.isPending}
              error={error}
            />
            <div className="flex flex-wrap justify-center gap-2">
              {[
                "A product launch for our new service",
                "A wedding for 120 guests",
                "A community celebration",
              ].map((example) => (
                <ActionButton
                  type="button"
                  key={example}
                  size="sm"
                  variant="outline"
                  isDisabled={create.isPending}
                  onClick={() => setIntent(example)}
                >
                  {example}
                </ActionButton>
              ))}
            </div>
            <div className="flex flex-col items-center gap-3 text-center">
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                isDisabled={intent.trim().length < 10 || create.isPending}
                onClick={() => create.mutate(true)}
              >
                Start with a manual template
              </ActionButton>
              <p className="m-0 max-w-xl text-xs text-foreground-muted">
                Briefs are private to this browser for up to seven days. You can
                edit, copy or download any event brief. Eventorch planning
                currently supports corporate events.
              </p>
            </div>
          </>
        ) : query.isPending ? (
          <div
            className="flex flex-col gap-5"
            aria-label="Loading your draft"
            role="status"
          >
            <LoadingSkeleton className="h-8 w-2/3" />
            <LoadingSkeleton className="h-72 w-full" />
            <p>Loading your saved brief…</p>
          </div>
        ) : !draft ? (
          <InlineNotice
            tone="danger"
            title="Could not open this brief"
            actions={
              <>
                <ActionButton
                  variant="outline"
                  onClick={() => void query.refetch()}
                >
                  Try again
                </ActionButton>
                <ActionButton href="/brief-builder">
                  Start a new brief
                </ActionButton>
              </>
            }
          >
            {query.error?.message ??
              "This draft isn't available in this browser. You can use a previously exported copy or start a new brief."}
          </InlineNotice>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="flex min-w-0 flex-col gap-2">
                <AiGeneratedMarker
                  description="Editable source brief. AI suggestions remain labeled until you adopt or edit them."
                  label={
                    draft.content?.fields.some(
                      (field) => field.origin === "AI_SUGGESTION",
                    )
                      ? "AI-assisted source brief"
                      : "Editable source brief"
                  }
                />
                <h1
                  ref={title}
                  tabIndex={-1}
                  className="m-0 break-words text-2xl font-semibold tracking-tight outline-none"
                >
                  {workingTitle}
                </h1>
                <p className="m-0 text-xs text-foreground-muted">
                  {unsaved
                    ? "Unsaved changes"
                    : `Saved revision ${draft.revision}`}{" "}
                  · Available in this browser until{" "}
                  {new Date(draft.expiresAt).toLocaleDateString()}
                </p>
              </div>
              {draft.content ? (
                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton
                    variant="outline"
                    size="sm"
                    isDisabled={unsaved || Boolean(exporting)}
                    isLoading={exporting === "copy"}
                    onClick={() => void exportBrief("txt", true)}
                    icon={<Icon name="Copy" size={15} />}
                    isLeftIconVisible
                  >
                    Copy
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    size="sm"
                    isDisabled={unsaved || Boolean(exporting)}
                    isLoading={exporting === "docx"}
                    onClick={() => void exportBrief("docx")}
                    icon={<Icon name="Download" size={15} />}
                    isLeftIconVisible
                  >
                    DOCX
                  </ActionButton>
                  <ActionButton
                    variant="outline"
                    size="sm"
                    isDisabled={unsaved || Boolean(exporting)}
                    isLoading={exporting === "pdf"}
                    onClick={() => void exportBrief("pdf")}
                    icon={<Icon name="Download" size={15} />}
                    isLeftIconVisible
                  >
                    PDF
                  </ActionButton>
                  {draft.lifecycle === "ACTIVE" ? (
                    <ActionButton
                      size="sm"
                      isDisabled={!unsaved || busy}
                      isLoading={update.isPending}
                      onClick={() =>
                        update.mutate(() =>
                          service.save(draft.id, draft.revision, [
                            ...edits.values(),
                          ]),
                        )
                      }
                    >
                      Save changes
                    </ActionButton>
                  ) : null}
                </div>
              ) : null}
            </div>
            {error || query.error ? (
              <InlineNotice
                tone="danger"
                title="Your saved revision is safe"
                actions={
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      unsaved ? setConfirmation("reload") : void query.refetch()
                    }
                  >
                    Reload saved brief
                  </ActionButton>
                }
              >
                {error ?? query.error?.message}
              </InlineNotice>
            ) : null}
            <p className="sr-only" role="status" aria-live="polite">
              {status}
            </p>
            {active ? (
              <InlineNotice
                tone="info"
                title={
                  draft.attempt?.status === "QUEUED"
                    ? "Your brief is queued"
                    : draft.attempt?.status === "VALIDATING"
                      ? "Checking the generated brief"
                      : "Drafting your event brief"
                }
                actions={
                  <ActionButton
                    size="sm"
                    variant="outline"
                    isDisabled={update.isPending}
                    onClick={() =>
                      update.mutate(() =>
                        service.cancel(draft.id, draft.attempt!.id),
                      )
                    }
                  >
                    Cancel generation
                  </ActionButton>
                }
              >
                Your description is saved. You can leave this page and return in
                this browser.
              </InlineNotice>
            ) : null}
            {failed ? (
              <InlineNotice
                tone="warning"
                title="Generation did not complete"
                actions={
                  !draft.content ? (
                    <ActionButton
                      size="sm"
                      variant="outline"
                      isDisabled={update.isPending}
                      onClick={() =>
                        update.mutate(() =>
                          service.save(draft.id, draft.revision, []),
                        )
                      }
                    >
                      Use a manual template
                    </ActionButton>
                  ) : undefined
                }
              >
                {draft.attempt?.message}
              </InlineNotice>
            ) : null}
            {proposal ? (
              <AiSuggestionCard
                title="Review the proposed refinement"
                description="Applying replaces the changed fields shown below. Your previous revision remains in history."
                onApply={() =>
                  update.mutate(() =>
                    service.apply(draft.id, draft.revision, draft.attempt!.id),
                  )
                }
                onDismiss={() =>
                  update.mutate(() =>
                    service.dismiss(draft.id, draft.attempt!.id),
                  )
                }
                isApplying={update.isPending}
                actionsEnabled={!unsaved && !busy}
                items={
                  <div className="flex flex-col gap-4">
                    {changed.map((field) => (
                      <div key={field.key} className="flex flex-col gap-1">
                        <p className="m-0 text-sm font-medium">
                          {
                            draft.definitions.find(
                              (definition) => definition.key === field.key,
                            )?.label
                          }
                        </p>
                        <p className="m-0 break-words whitespace-pre-wrap text-xs text-foreground-muted">
                          Current:{" "}
                          {draft.content?.fields.find(
                            (saved) => saved.key === field.key,
                          )?.value ?? "Not decided"}
                        </p>
                        <p className="m-0 break-words whitespace-pre-wrap text-sm">
                          Proposed: {field.value ?? "Not decided"}
                        </p>
                      </div>
                    ))}
                  </div>
                }
              />
            ) : null}
            <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <ContentPanel className="min-w-0 overflow-visible">
                <ContentPanelBody className="p-5 sm:p-7">
                  {draft.content ? (
                    <BriefDocumentEditor
                      draft={draft}
                      edits={edits}
                      onEdit={edit}
                      disabled={busy}
                    />
                  ) : (
                    <div className="flex flex-col gap-3">
                      <h2 className="m-0 text-lg font-semibold">
                        Your event description
                      </h2>
                      <p className="m-0 break-words whitespace-pre-wrap text-sm leading-relaxed">
                        {draft.intent}
                      </p>
                      <p className="m-0 text-sm text-foreground-muted">
                        The generated brief will appear here when it is ready.
                      </p>
                    </div>
                  )}
                </ContentPanelBody>
              </ContentPanel>
              <aside className="flex min-w-0 flex-col gap-7 lg:sticky lg:top-6 lg:self-start">
                {draft.lifecycle === "ACTIVE" ? (
                  <section
                    className="flex flex-col gap-3"
                    aria-label="Refine your brief"
                  >
                    <h2 className="m-0 text-lg font-semibold">
                      {draft.content
                        ? "Refine the brief"
                        : "Try generation again"}
                    </h2>
                    {unsaved ? (
                      <p className="m-0 text-xs text-foreground-muted">
                        Save your edits before asking for a refinement or
                        exporting.
                      </p>
                    ) : null}
                    <PromptComposer
                      compact
                      label="Changes to your brief"
                      value={instruction}
                      onChange={(value) => {
                        setInstruction(value);
                        setError(null);
                      }}
                      onSubmit={generate}
                      submitLabel={
                        draft.content
                          ? "Suggest changes"
                          : retryingInitialGeneration
                            ? "Retry generation"
                            : "Generate brief"
                      }
                      pendingLabel="Generating…"
                      placeholder={
                        draft.content
                          ? "Make the programme more interactive…"
                          : retryingInitialGeneration
                            ? "Optional: add detail for this attempt…"
                            : "Describe any extra detail, or ask to retry…"
                      }
                      hint={
                        draft.content
                          ? "Name the field when changing a supplied or adopted detail. Review proposed changes before applying them."
                          : retryingInitialGeneration
                            ? "Leave this blank to retry the saved event description."
                            : "Add any extra detail to guide the first generation."
                      }
                      minLength={retryingInitialGeneration ? 0 : 1}
                      isDisabled={
                        unsaved || update.isPending || handoffsPending > 0
                      }
                      isPending={active}
                      onCancel={
                        draft.attempt
                          ? () =>
                              update.mutate(() =>
                                service.cancel(draft.id, draft.attempt!.id),
                              )
                          : undefined
                      }
                    />
                    {!draft.generationAvailable ? (
                      <p className="m-0 text-xs text-foreground-muted">
                        AI generation is currently unavailable. You can edit the
                        template and export it.
                      </p>
                    ) : null}
                  </section>
                ) : null}
                {draft.content ? (
                  <section
                    className="flex flex-col gap-4"
                    aria-label="Continue planning"
                  >
                    <BriefHandoff
                      draft={draft}
                      hasUnsavedChanges={unsaved}
                      continueToPlanning={continueToPlanning}
                      acceptedRevision={acceptedRevision}
                    />
                  </section>
                ) : null}
                <section
                  className="flex flex-col gap-3"
                  aria-label="Brief source and history"
                >
                  <h2 className="m-0 text-sm font-semibold">
                    Source and open decisions
                  </h2>
                  <p className="m-0 break-words whitespace-pre-wrap text-xs leading-relaxed text-foreground-muted">
                    {draft.intent}
                  </p>
                  <p className="m-0 text-xs text-foreground-muted">
                    Suggestions retain their AI origin after adoption. Undecided
                    details stay open. This source brief does not record client
                    approval, bookings or spending authority.
                  </p>
                  {draft.history.length > 1 && draft.lifecycle === "ACTIVE" ? (
                    <>
                      <SelectField
                        id="brief-history"
                        label="Saved revisions"
                        placeholder="Choose a revision"
                        value={restoreRevision}
                        onValueChange={setRestoreRevision}
                        disabled={busy || unsaved}
                        options={draft.history.map((revision) => ({
                          value: String(revision.revision),
                          label: `Revision ${revision.revision}${revision.revision === draft.revision ? " (current)" : ""}`,
                        }))}
                      />
                      <ActionButton
                        variant="outline"
                        size="sm"
                        isDisabled={
                          !restoreRevision ||
                          Number(restoreRevision) === draft.revision ||
                          busy ||
                          unsaved
                        }
                        onClick={() =>
                          update.mutate(() =>
                            service.restore(
                              draft.id,
                              draft.revision,
                              Number(restoreRevision),
                            ),
                          )
                        }
                      >
                        Restore as a new revision
                      </ActionButton>
                    </>
                  ) : null}
                  {draft.lifecycle === "ACTIVE" ? (
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      isDisabled={
                        update.isPending ||
                        remove.isPending ||
                        handoffsPending > 0
                      }
                      onClick={() => setConfirmation("delete")}
                    >
                      Delete this draft
                    </ActionButton>
                  ) : null}
                </section>
              </aside>
            </div>
          </>
        )}
      </main>
      <ConfirmDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setConfirmation(null);
        }}
        title={
          confirmation === "delete"
            ? "Delete this draft?"
            : "Discard unsaved changes?"
        }
        description={
          confirmation === "delete"
            ? "This browser will lose access to the draft and its revisions. Download a copy first if you want to keep it."
            : "Your last saved revision remains available. The edits on this page have not been saved."
        }
        confirmLabel={
          confirmation === "delete" ? "Delete draft" : "Discard changes"
        }
        destructive
        isPending={remove.isPending}
        onConfirm={() => {
          if (confirmation === "delete") remove.mutate();
          else {
            setEdits(new Map());
            if (confirmation === "new") router.push("/brief-builder");
            else void query.refetch();
            setConfirmation(null);
          }
        }}
      />
    </div>
  );
}
