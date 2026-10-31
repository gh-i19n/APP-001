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
      <WorkspaceTabList className="grid h-auto w-full grid-cols-2 justify-start sm:flex">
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
                      rows={field.value && field.value.length > 100 ? 3 : 2}
                      maxLength={2000}
                      disabled={disabled}
                      placeholder={
                        field.disposition === "NOT_APPLICABLE"
                          ? "Not applicable"
                          : "Not decided yet — add a detail when you know it"
                      }
                      aria-describedby={`${id}-origin`}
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
