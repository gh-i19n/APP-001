"use client";

import {
  ObjectiveRow,
  ObjectiveRowList,
} from "@/features/concept/components/objective-row";
import {
  useObjectives,
  useSaveObjectivesMutation,
} from "@/features/concept/hooks/use-planning";
import type { ObjectiveDto } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { cn } from "@eventorch/ui/lib/utils";
import {
  FormControl,
  FormControlDescription,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { useEffect, useState } from "react";

interface ObjectivesEditorProps {
  readonly planId: string;
  readonly eventId?: string;
  readonly readOnly?: boolean;
  readonly className?: string;
  readonly openEditor?: boolean;
  readonly onEditorOpenChange?: (open: boolean) => void;
}

const METRIC_OPTIONS = [
  { value: "__none__", label: "No metric" },
  { value: "Registration target", label: "Registration target" },
  { value: "Attendance rate", label: "Attendance rate" },
  { value: "Lead generation", label: "Lead generation" },
  { value: "Media reach", label: "Media reach" },
  { value: "Sponsor satisfaction", label: "Sponsor satisfaction" },
  { value: "Client satisfaction", label: "Client satisfaction" },
  { value: "Employee engagement", label: "Employee engagement" },
  { value: "Budget variance", label: "Budget variance" },
] as const;

const PRIORITY_OPTIONS = [
  { value: 1, label: "P1" },
  { value: 2, label: "P2" },
  { value: 3, label: "P3" },
  { value: 4, label: "P4" },
  { value: 5, label: "P5" },
] as const;

// Let the shared controls supply the standard 40px field height.
const EDIT_FIELD_BASE = "min-w-0 rounded-md bg-surface-subtle shadow-none";
const EDIT_INPUT_CLASS = cn(
  EDIT_FIELD_BASE,
  "px-3 text-sm placeholder:text-sm",
);
const EDIT_SELECT_CLASS = cn(
  EDIT_FIELD_BASE,
  "px-3 text-sm data-[placeholder]:text-sm",
);

interface DraftRow {
  text: string;
  metric: string;
  target: string;
  measurementMethod: string;
  priority: number;
}

/**
 * Presents measurable Concept objectives and switches to an editable working
 * form only for authorized planners. These objectives are the success test for
 * the Big Idea rather than a separate planning artifact.
 */
export function ObjectivesEditor({
  planId,
  eventId,
  readOnly = false,
  className,
  openEditor = false,
  onEditorOpenChange,
}: ObjectivesEditorProps) {
  const { data: objectives } = useObjectives(planId);
  const saveMutation = useSaveObjectivesMutation(planId, eventId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftRow[]>([]);

  function setEditorOpen(open: boolean) {
    setEditing(open);
    onEditorOpenChange?.(open);
  }

  useEffect(() => {
    if (openEditor) setEditing(true);
  }, [openEditor]);

  useEffect(() => {
    if (!readOnly) return;
    setEditing(false);
    setDraft([]);
  }, [readOnly]);

  const items = (objectives ?? []).map((o: ObjectiveDto) => ({
    text: o.text,
    metric: o.metric ?? "",
    target: o.target ?? "",
    measurementMethod: o.measurementMethod ?? "",
    priority: o.priority,
  }));

  function startEditing() {
    if (readOnly) return;
    const rows = (objectives ?? []).map((o: ObjectiveDto) => ({
      text: o.text,
      metric: o.metric ?? "",
      target: o.target ?? "",
      measurementMethod: o.measurementMethod ?? "",
      priority: o.priority,
    }));
    setDraft(
      rows.length > 0
        ? rows
        : [
            {
              text: "",
              metric: "",
              target: "",
              measurementMethod: "",
              priority: 3,
            },
          ],
    );
    setEditorOpen(true);
  }

  function cancelEditing() {
    setEditorOpen(false);
    setDraft([]);
  }

  function addRow() {
    if (readOnly) return;
    setDraft([
      ...draft,
      { text: "", metric: "", target: "", measurementMethod: "", priority: 3 },
    ]);
  }

  function updateRow(
    idx: number,
    field: keyof DraftRow,
    value: string | number,
  ) {
    setDraft(
      draft.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    );
  }

  function removeRow(idx: number) {
    setDraft(draft.filter((_, i) => i !== idx));
  }

  function handleSave() {
    if (readOnly) return;
    const valid = draft.filter((r) => r.text.trim());
    const payload = valid.map((r, i) => ({
      id: (objectives ?? [])[i]?.id ?? "",
      sortOrder: i,
      text: r.text.trim(),
      metric: r.metric.trim() || (null as unknown as string),
      target: r.target.trim() || (null as unknown as string),
      measurementMethod:
        r.measurementMethod.trim() || (null as unknown as string),
      priority: r.priority,
    }));
    saveMutation.mutate(payload, {
      onSuccess: () => {
        setEditorOpen(false);
        setDraft([]);
      },
    });
  }

  const hasItems = items.length > 0;
  const hasPersistedObjectives = (objectives?.length ?? 0) > 0;

  return (
    <div
      className={cn(hasItems ? "space-y-4" : "flex h-full flex-col", className)}
    >
      {hasItems ? (
        <div className={cn("flex items-center justify-between gap-3")}>
          <div>
            <p className={cn("m-0 text-sm font-medium text-foreground")}>
              {hasPersistedObjectives ? "Current objectives" : "Objectives"}
            </p>
            <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
              {items.length} measurable outcome{items.length === 1 ? "" : "s"}
            </p>
          </div>
          {!readOnly ? (
            <ActionButton
              ariaLabel="Edit objectives"
              onClick={startEditing}
              size="icon"
              type="button"
              variant="outline"
            >
              <Icon name="Edit" size={15} />
            </ActionButton>
          ) : null}
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-1 flex-col justify-center rounded-lg border border-dashed border-border bg-surface-subtle/50 px-4 py-6 text-center",
          )}
        >
          <p className={cn("m-0 text-sm italic text-foreground-muted")}>
            No objectives yet — these come from the confirmed Brief
            Understanding.
          </p>
          {!readOnly ? (
            <ActionButton
              className={cn("mt-4")}
              onClick={startEditing}
              size="sm"
              type="button"
              variant="primary"
            >
              <Icon name="Add" size={13} />
              Add an objective
            </ActionButton>
          ) : null}
        </div>
      )}

      {hasItems ? (
        <ObjectiveRowList>
          {items.map((obj: DraftRow, index: number) => (
            <ObjectiveRow
              key={`${obj.priority}-${obj.text}-${index}`}
              measurementMethod={obj.measurementMethod}
              metric={obj.metric}
              priority={obj.priority}
              target={obj.target}
              text={obj.text}
            />
          ))}
        </ObjectiveRowList>
      ) : null}

      <AppDialog
        className={cn("sm:max-w-3xl")}
        description="Edit the measurable outcomes that define success for this event."
        footer={
          <div className={cn("flex items-center justify-between gap-3")}>
            <ActionButton
              className={cn("text-xs")}
              onClick={addRow}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Icon name="Add" size={13} />
              Add objective
            </ActionButton>
            <div className={cn("flex items-center gap-2")}>
              <ActionButton
                onClick={cancelEditing}
                size="sm"
                type="button"
                variant="outline"
              >
                Cancel
              </ActionButton>
              <ActionButton
                isDisabled={
                  saveMutation.isPending ||
                  !draft.some((row) => row.text.trim())
                }
                onClick={handleSave}
                size="sm"
                type="button"
                variant="primary"
              >
                {saveMutation.isPending ? "Saving…" : "Save objectives"}
              </ActionButton>
            </div>
          </div>
        }
        onOpenChange={(open) => {
          if (!open) cancelEditing();
        }}
        open={editing}
        title="Edit strategic objectives"
      >
        <div className={cn("space-y-5")}>
          <p className={cn("m-0 text-sm text-foreground-muted")}>
            Define each outcome, then specify how it will be measured and
            verified.
          </p>

          <div className={cn("space-y-4")}>
            {draft.map((obj, index) => (
              <div
                className={cn(
                  "rounded-xl border border-border bg-surface p-5 shadow-none",
                )}
                key={index}
              >
                <div
                  className={cn("mb-5 flex items-center justify-between gap-3")}
                >
                  <div className={cn("flex items-center gap-2")}>
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground",
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className={cn("text-sm font-medium text-foreground")}>
                      Objective {index + 1}
                    </span>
                  </div>
                  <ActionButton
                    ariaLabel={`Remove objective ${index + 1}`}
                    className={cn(
                      "size-8 text-foreground-muted hover:text-danger",
                    )}
                    onClick={() => removeRow(index)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <Icon name="CloseCircle" size={15} />
                  </ActionButton>
                </div>

                <div className={cn("space-y-5")}>
                  <FormControl>
                    <FormControlLabel
                      className={cn("text-sm font-medium text-foreground")}
                      htmlFor={`objective-statement-${index}`}
                    >
                      Objective statement
                    </FormControlLabel>
                    <TextInput
                      className={cn(EDIT_INPUT_CLASS, "w-full")}
                      aria-describedby={`objective-statement-help-${index}`}
                      id={`objective-statement-${index}`}
                      onChange={(e) => updateRow(index, "text", e.target.value)}
                      placeholder="What outcome must the event achieve?"
                      value={obj.text}
                    />
                    <FormControlDescription
                      className={cn(
                        "m-0 text-[13px] italic leading-5 text-foreground-muted",
                      )}
                      id={`objective-statement-help-${index}`}
                    >
                      Describe the specific result the event should deliver.
                    </FormControlDescription>
                  </FormControl>

                  <div className={cn("grid gap-5 sm:grid-cols-2")}>
                    <FormControl>
                      <FormControlLabel
                        className={cn("text-sm font-medium text-foreground")}
                        htmlFor={`objective-metric-${index}`}
                      >
                        Metric
                      </FormControlLabel>
                      <SelectControl
                        onValueChange={(val) =>
                          updateRow(
                            index,
                            "metric",
                            val === "__none__" ? "" : val,
                          )
                        }
                        value={obj.metric || undefined}
                      >
                        <SelectControlTrigger
                          aria-describedby={`objective-metric-help-${index}`}
                          className={cn(EDIT_SELECT_CLASS, "w-full")}
                          id={`objective-metric-${index}`}
                        >
                          <SelectControlValue placeholder="No metric" />
                        </SelectControlTrigger>
                        <SelectControlContent>
                          {METRIC_OPTIONS.map((opt) => (
                            <SelectControlItem
                              key={opt.value}
                              value={opt.value}
                            >
                              {opt.label}
                            </SelectControlItem>
                          ))}
                        </SelectControlContent>
                      </SelectControl>
                      <FormControlDescription
                        className={cn(
                          "m-0 text-[13px] italic leading-5 text-foreground-muted",
                        )}
                        id={`objective-metric-help-${index}`}
                      >
                        Choose the measure that best tracks this outcome.
                      </FormControlDescription>
                    </FormControl>

                    <FormControl>
                      <FormControlLabel
                        className={cn("text-sm font-medium text-foreground")}
                        htmlFor={`objective-priority-${index}`}
                      >
                        Priority
                      </FormControlLabel>
                      <SelectControl
                        onValueChange={(val) =>
                          updateRow(index, "priority", Number(val))
                        }
                        value={String(obj.priority)}
                      >
                        <SelectControlTrigger
                          aria-describedby={`objective-priority-help-${index}`}
                          className={cn(EDIT_SELECT_CLASS, "w-full")}
                          id={`objective-priority-${index}`}
                        >
                          <SelectControlValue />
                        </SelectControlTrigger>
                        <SelectControlContent>
                          {PRIORITY_OPTIONS.map((opt) => (
                            <SelectControlItem
                              key={opt.value}
                              value={String(opt.value)}
                            >
                              {opt.label}
                            </SelectControlItem>
                          ))}
                        </SelectControlContent>
                      </SelectControl>
                      <FormControlDescription
                        className={cn(
                          "m-0 text-[13px] italic leading-5 text-foreground-muted",
                        )}
                        id={`objective-priority-help-${index}`}
                      >
                        P1 is highest priority; P5 is lowest.
                      </FormControlDescription>
                    </FormControl>
                  </div>

                  <div className={cn("grid gap-5 sm:grid-cols-2")}>
                    <FormControl>
                      <FormControlLabel
                        className={cn("text-sm font-medium text-foreground")}
                        htmlFor={`objective-target-${index}`}
                      >
                        Target
                      </FormControlLabel>
                      <TextInput
                        aria-describedby={`objective-target-help-${index}`}
                        className={cn(EDIT_INPUT_CLASS, "w-full")}
                        id={`objective-target-${index}`}
                        onChange={(e) =>
                          updateRow(index, "target", e.target.value)
                        }
                        placeholder="e.g. 500 leads or 80%"
                        value={obj.target}
                      />
                      <FormControlDescription
                        className={cn(
                          "m-0 text-[13px] italic leading-5 text-foreground-muted",
                        )}
                        id={`objective-target-help-${index}`}
                      >
                        Set a number or threshold that signals success.
                      </FormControlDescription>
                    </FormControl>
                    <FormControl>
                      <FormControlLabel
                        className={cn("text-sm font-medium text-foreground")}
                        htmlFor={`objective-method-${index}`}
                      >
                        Measurement method
                      </FormControlLabel>
                      <TextInput
                        className={cn(EDIT_INPUT_CLASS, "w-full")}
                        id={`objective-method-${index}`}
                        aria-describedby={`objective-method-help-${index}`}
                        onChange={(e) =>
                          updateRow(index, "measurementMethod", e.target.value)
                        }
                        placeholder="e.g. CRM export or survey"
                        value={obj.measurementMethod}
                      />
                      <FormControlDescription
                        className={cn(
                          "m-0 text-[13px] italic leading-5 text-foreground-muted",
                        )}
                        id={`objective-method-help-${index}`}
                      >
                        Explain where or how the result will be checked.
                      </FormControlDescription>
                    </FormControl>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </AppDialog>
    </div>
  );
}
