"use client";

import type {
  AuthoredBriefField,
  BriefDraftView,
  BriefFieldEdit,
} from "@eventorch/api/contracts/brief-authoring";
import { BRIEF_CHAPTERS } from "@eventorch/api/contracts/brief-authoring";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  FormControl,
  FormControlGroup,
  TextAreaInput,
} from "@eventorch/ui/components/form-controls";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  WorkspaceTabs,
  WorkspaceTabList,
  WorkspaceTab,
  WorkspaceTabPanel,
} from "@eventorch/ui/components/workspace-tabs";

const labels = {
  PROVIDED: "Supplied by you",
  PROPOSED: "AI suggestion",
  ADOPTED: "Suggestion adopted",
  UNKNOWN: "Not decided yet",
  NOT_APPLICABLE: "Not applicable",
} as const;

interface Properties {
  readonly draft: BriefDraftView;
  readonly edits: ReadonlyMap<string, BriefFieldEdit>;
  readonly onEdit: (edit: BriefFieldEdit) => void;
  readonly disabled: boolean;
}

/** Product document editing; shared UI owns controls and accessible chapter navigation. */
export function BriefDocumentEditor({
  draft,
  edits,
  onEdit,
  disabled,
}: Properties) {
  if (!draft.content) return null;
  function effective(field: AuthoredBriefField): BriefFieldEdit {
    return edits.get(field.key) ?? field;
  }
  return (
    <WorkspaceTabs
      defaultValue="1"
      label="Event brief chapters"
      className="flex flex-col gap-6"
    >
      <WorkspaceTabList className="sticky top-0 z-20 -mx-5 grid h-auto w-auto max-w-none grid-cols-2 self-stretch bg-surface/95 px-5 py-2 backdrop-blur-sm sm:-mx-7 sm:grid-cols-4 sm:px-7">
        {BRIEF_CHAPTERS.map((chapter) => (
          <WorkspaceTab key={chapter.id} value={String(chapter.id)}>
            {chapter.shortTitle}
          </WorkspaceTab>
        ))}
      </WorkspaceTabList>
      {BRIEF_CHAPTERS.map((chapter) => (
        <WorkspaceTabPanel
          key={chapter.id}
          value={String(chapter.id)}
          className="m-0"
        >
          <h2 className="m-0 mb-6 text-lg font-semibold">{chapter.title}</h2>
          <FormControlGroup className="gap-7">
            {draft.definitions
              .filter((definition) => definition.chapter === chapter.id)
              .map((definition) => {
                const saved = draft.content?.fields.find(
                  (field) => field.key === definition.key,
                );
                if (!saved) return null;
                const field = effective(saved);
                const id = `brief-field-${field.key}`;
                return (
                  <FormControl
                    key={field.key}
                    label={definition.label}
                    htmlFor={id}
                    description={
                      definition.guidance ? (
                        <span id={`${id}-guidance`}>{definition.guidance}</span>
                      ) : undefined
                    }
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        variant={
                          field.disposition === "PROPOSED"
                            ? "warning"
                            : "secondary"
                        }
                      >
                        {labels[field.disposition]}
                      </StatusPill>
                      {saved.origin === "AI_SUGGESTION" &&
                      field.disposition === "ADOPTED" ? (
                        <span className="text-xs text-foreground-muted">
                          AI origin retained
                        </span>
                      ) : null}
                    </div>
                    <TextAreaInput
                      id={id}
                      value={field.value ?? ""}
                      onChange={(event) =>
                        onEdit({
                          key: field.key,
                          value: event.target.value || null,
                          disposition: event.target.value.trim()
                            ? "PROVIDED"
                            : "UNKNOWN",
                        })
                      }
                      rows={Math.min(
                        12,
                        Math.max(
                          3,
                          field.value?.split("\n").length ?? 0,
                          Math.ceil((field.value?.length ?? 0) / 90),
                        ),
                      )}
                      maxLength={2000}
                      disabled={disabled}
                      placeholder={
                        field.disposition === "NOT_APPLICABLE"
                          ? "Not applicable"
                          : "Not decided yet — add a detail when you know it"
                      }
                      aria-describedby={
                        definition.guidance
                          ? `${id}-guidance ${id}-origin`
                          : `${id}-origin`
                      }
                    />
                    <div
                      id={`${id}-origin`}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-xs text-foreground-muted">
                        {field.disposition === "PROPOSED"
                          ? "Review this suggestion before using it as a planning detail."
                          : "You can leave this undecided."}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {field.disposition === "PROPOSED" ? (
                          <ActionButton
                            type="button"
                            size="sm"
                            variant="outline"
                            isDisabled={disabled}
                            icon={<Icon name="Check" size={14} />}
                            isLeftIconVisible
                            onClick={() =>
                              onEdit({ ...field, disposition: "ADOPTED" })
                            }
                          >
                            Adopt suggestion
                          </ActionButton>
                        ) : null}
                        {field.value ||
                        field.disposition !== "NOT_APPLICABLE" ? (
                          <ActionButton
                            type="button"
                            size="sm"
                            variant="ghost"
                            isDisabled={disabled}
                            onClick={() =>
                              onEdit({
                                key: field.key,
                                value: null,
                                disposition: "NOT_APPLICABLE",
                              })
                            }
                          >
                            Not applicable
                          </ActionButton>
                        ) : null}
                        {field.disposition === "NOT_APPLICABLE" ? (
                          <ActionButton
                            type="button"
                            size="sm"
                            variant="ghost"
                            isDisabled={disabled}
                            onClick={() =>
                              onEdit({
                                key: field.key,
                                value: null,
                                disposition: "UNKNOWN",
                              })
                            }
                          >
                            Leave undecided
                          </ActionButton>
                        ) : null}
                      </div>
                    </div>
                  </FormControl>
                );
              })}
          </FormControlGroup>
        </WorkspaceTabPanel>
      ))}
    </WorkspaceTabs>
  );
}
