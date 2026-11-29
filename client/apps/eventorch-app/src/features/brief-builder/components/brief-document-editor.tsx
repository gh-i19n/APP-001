"use client";

import { EVENT_CURRENCY_OPTIONS } from "@/shared/currency/currency-options";
import { EVENT_TIMEZONE_OPTIONS } from "@/shared/timezone/timezone-options";
import type {
  AuthoredBriefField,
  BriefDraftView,
  BriefFieldEdit,
} from "@eventorch/api/contracts/brief-authoring";
import { BRIEF_CHAPTERS } from "@eventorch/api/contracts/brief-authoring";
import { cleanBriefTitle } from "../utilities/brief-title";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { ComboboxControl } from "@eventorch/ui/components/combobox-control";
import { DetailDisclosure } from "@eventorch/ui/components/detail-disclosure";
import { DatePicker } from "@eventorch/ui/components/inputs/date-picker/index";
import {
  FormControl,
  FormControlGroup,
  FormControlLabel,
  TextAreaInput,
  TextInput,
  type TextInputProperties,
} from "@eventorch/ui/components/form-controls";
import {
  WorkspaceTabs,
  WorkspaceTabList,
  WorkspaceTab,
  WorkspaceTabPanel,
} from "@eventorch/ui/components/workspace-tabs";

const labels = {
  PROVIDED: "Your detail",
  PROPOSED: "AI suggestion",
  ADOPTED: "Accepted",
  UNKNOWN: "Not decided yet",
  NOT_APPLICABLE: "Not applicable",
} as const;

const sourceDescriptions = {
  PROVIDED: "Added or edited by you.",
  PROPOSED: "Suggested by AI. Review this detail before accepting it.",
  ADOPTED: "Accepted by you. The original source is saved in brief history.",
  UNKNOWN: "Undecided. Add this detail when you have the information.",
  NOT_APPLICABLE: "Marked as not applicable to this event.",
} as const;

type SingleLineControl = Pick<
  TextInputProperties,
  "type" | "min" | "max" | "step" | "inputMode" | "maxLength"
>;
const shortText = { type: "text", maxLength: 200 } as const;
const attendanceCount = {
  type: "number",
  min: 0,
  max: 10_000_000,
  step: 1,
  inputMode: "numeric",
} as const;
const singleLineControls: Readonly<
  Record<string, SingleLineControl | undefined>
> = {
  eventName: shortText,
  host: shortText,
  venue: shortText,
  city: shortText,
  country: shortText,
  onsiteCount: attendanceCount,
  onlineCount: attendanceCount,
  budget: {
    type: "number",
    min: 0,
    max: 9_999_999_999.99,
    step: "0.01",
    inputMode: "decimal",
  },
};
const dateFields = new Set(["startDate", "endDate"]);
const pairedFields = new Set([
  "startDate",
  "endDate",
  "onsiteCount",
  "onlineCount",
  "city",
  "country",
  "budget",
  "currency",
]);
const fieldLabels: Readonly<Record<string, string>> = {
  eventName: "Event title",
  startDate: "Start date",
  endDate: "End date",
  timezone: "Timezone",
  onsiteCount: "Onsite attendees",
  onlineCount: "Online attendees",
  budget: "Planning budget",
  currency: "Budget currency",
  venue: "Venue name",
};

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
    const value = edits.get(field.key) ?? field;
    return field.key === "eventName"
      ? { ...value, value: cleanBriefTitle(value.value) }
      : value;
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
          <h2 className="m-0 mb-2 text-lg font-semibold">{chapter.title}</h2>
          <p className="m-0 mb-6 text-sm text-foreground-muted">
            Add what you know and review any suggestions. Other details can stay
            undecided.
          </p>
          <FormControlGroup className="grid gap-7 sm:grid-cols-2">
            {draft.definitions
              .filter((definition) => definition.chapter === chapter.id)
              .map((definition) => {
                const saved = draft.content?.fields.find(
                  (field) => field.key === definition.key,
                );
                if (!saved) return null;
                const field = effective(saved);
                const id = `brief-field-${field.key}`;
                const label = fieldLabels[field.key] ?? definition.label;
                const describedBy =
                  field.disposition === "UNKNOWN" ? undefined : `${id}-origin`;
                const singleLineControl = singleLineControls[field.key];
                function changeValue(value: string) {
                  onEdit({
                    key: field.key,
                    value: value || null,
                    disposition: value.trim() ? "PROVIDED" : "UNKNOWN",
                  });
                }
                return (
                  <FormControl
                    key={field.key}
                    className={
                      pairedFields.has(field.key) ? undefined : "sm:col-span-2"
                    }
                    aria-labelledby={`${id}-label`}
                  >
                    <DetailDisclosure
                      compact
                      contentTone="subtle"
                      label="Details"
                      accessibleLabel={`Details for ${label}`}
                      primaryContent={
                        <div className="space-y-3">
                          {field.key === "timezone" ||
                          field.key === "currency" ? (
                            <ComboboxControl
                              id={id}
                              label={label}
                              value={field.value ?? ""}
                              options={
                                field.key === "timezone"
                                  ? EVENT_TIMEZONE_OPTIONS
                                  : EVENT_CURRENCY_OPTIONS
                              }
                              onValueChange={changeValue}
                              disabled={disabled}
                              describedBy={describedBy}
                              placeholder="Not decided yet"
                              searchPlaceholder={
                                field.key === "timezone"
                                  ? "Search city or timezone…"
                                  : "Search currency name or code…"
                              }
                              clearable
                            />
                          ) : dateFields.has(field.key) ? (
                            <DatePicker
                              id={id}
                              value={field.value ?? undefined}
                              onChange={changeValue}
                              disabled={disabled}
                              ariaDescribedBy={describedBy}
                              placeholder={
                                field.disposition === "NOT_APPLICABLE"
                                  ? "Not applicable"
                                  : "Choose a date when decided"
                              }
                            />
                          ) : singleLineControl ? (
                            <TextInput
                              {...singleLineControl}
                              id={id}
                              value={field.value ?? ""}
                              onChange={(event) =>
                                changeValue(event.target.value)
                              }
                              disabled={disabled}
                              placeholder={
                                field.disposition === "NOT_APPLICABLE"
                                  ? "Not applicable"
                                  : "Not decided yet"
                              }
                              aria-describedby={describedBy}
                            />
                          ) : (
                            <TextAreaInput
                              id={id}
                              value={field.value ?? ""}
                              onChange={(event) =>
                                changeValue(event.target.value)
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
                              aria-describedby={describedBy}
                            />
                          )}
                          {field.disposition === "PROPOSED" ? (
                            <div className="flex justify-start">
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
                            </div>
                          ) : null}
                        </div>
                      }
                      summary={
                        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                          <FormControlLabel id={`${id}-label`} htmlFor={id}>
                            {label}
                          </FormControlLabel>
                          {field.disposition !== "UNKNOWN" ? (
                            <span
                              id={`${id}-origin`}
                              className="inline-flex items-center gap-1 text-xs text-foreground-muted"
                            >
                              {field.disposition === "ADOPTED" ? (
                                <Icon
                                  name="Check"
                                  size={12}
                                  aria-hidden="true"
                                />
                              ) : null}
                              {labels[field.disposition]}
                            </span>
                          ) : null}
                        </div>
                      }
                    >
                      <div className="flex items-start gap-3">
                        <Icon
                          name="Info"
                          size={16}
                          aria-hidden="true"
                          className="mt-1 shrink-0 text-foreground-muted"
                        />
                        <div className="min-w-0 flex-1 space-y-4">
                          {definition.guidance ? (
                            <p className="m-0 max-w-prose text-sm leading-relaxed text-foreground">
                              {field.key === "eventName"
                                ? "Choose a clear, recognisable event name. You can change it later."
                                : definition.guidance}
                            </p>
                          ) : null}
                          <p className="m-0 max-w-prose text-xs leading-relaxed text-foreground-muted">
                            {saved.origin === "AI_SUGGESTION" &&
                            field.disposition === "ADOPTED"
                              ? "AI suggestion accepted by you. The original source is saved in brief history."
                              : sourceDescriptions[field.disposition]}
                          </p>
                          <ActionButton
                            type="button"
                            size="sm"
                            variant="link"
                            className="h-auto min-h-11 justify-start px-0 py-1 text-xs sm:min-h-8"
                            isDisabled={disabled}
                            onClick={() =>
                              onEdit({
                                key: field.key,
                                value: null,
                                disposition:
                                  field.disposition === "NOT_APPLICABLE"
                                    ? "UNKNOWN"
                                    : "NOT_APPLICABLE",
                              })
                            }
                          >
                            {field.disposition === "NOT_APPLICABLE"
                              ? "Leave undecided"
                              : "Mark as not applicable"}
                          </ActionButton>
                        </div>
                      </div>
                    </DetailDisclosure>
                  </FormControl>
                );
              })}
          </FormControlGroup>
        </WorkspaceTabPanel>
      ))}
    </WorkspaceTabs>
  );
}
