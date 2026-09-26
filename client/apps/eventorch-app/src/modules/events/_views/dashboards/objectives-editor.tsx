"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { useEffect, useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Input } from "@eventorch/ui/components/input";
import { MainButton } from "@eventorch/ui/lib/button/index";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useObjectives,
  useSaveObjectivesMutation,
} from "../../hooks/use-corporate-plan";
import type { ObjectiveDto } from "../../types/corporate-planning";
import { ObjectiveRow, ObjectiveRowList } from "./objective-row";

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

// One source of truth for the compact edit-field look, so the four inputs and
// two selects in a row stay identical instead of each carrying its own copy of
// the same class string (which is how they silently drift apart). Fields are
// small (h-8) and quiet to suit the narrow objectives rail; callers add only
// what differs (width, text size) after this base.
const EDIT_FIELD_BASE = "h-8 min-w-0 rounded-md bg-surface-subtle shadow-none";
// `placeholder:text-xs` overrides the Input primitive's built-in
// `placeholder:text-sm` so the placeholder matches the small field text; the
// `data-[placeholder]` variant does the same for the metric/priority selects.
const EDIT_INPUT_CLASS = cn(
  EDIT_FIELD_BASE,
  "px-2.5 text-xs placeholder:text-xs",
);
const EDIT_SELECT_CLASS = cn(
  EDIT_FIELD_BASE,
  "px-2 text-xs data-[placeholder]:text-xs",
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
        : [{ text: "", metric: "", target: "", measurementMethod: "", priority: 3 }],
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
    <div className={cn(hasItems ? "space-y-4" : "flex h-full flex-col", className)}>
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
            <MainButton
              ariaLabel="Edit objectives"
              onClick={startEditing}
              size="icon"
              type="button"
              variant="outline"
            >
              <Icon name="Edit" size={15} />
            </MainButton>
          ) : null}
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-1 flex-col justify-center rounded-lg border border-dashed border-border bg-surface-subtle/50 px-4 py-6 text-center",
          )}
        >
          <p className={cn("m-0 text-sm text-foreground-muted")}>
            No objectives yet — these come from the confirmed Brief
            Understanding.
          </p>
          {!readOnly ? (
            <MainButton
              className={cn("mt-4")}
              onClick={startEditing}
              size="sm"
              type="button"
              variant="primary"
            >
              <Icon name="Add" size={13} />
              Add an objective
            </MainButton>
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
            <MainButton
              className={cn("text-xs")}
              onClick={addRow}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Icon name="Add" size={13} />
              Add objective
            </MainButton>
            <div className={cn("flex items-center gap-2")}>
              <MainButton
                onClick={cancelEditing}
                size="sm"
                type="button"
                variant="outline"
              >
                Cancel
              </MainButton>
              <MainButton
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
              </MainButton>
            </div>
          </div>
        }
        onOpenChange={(open) => {
          if (!open) cancelEditing()
        }}
        open={editing}
        title="Edit strategic objectives"
      >
        <div className={cn("space-y-4")}>
          <div className={cn("rounded-lg bg-surface-subtle px-4 py-3")}>
            <p className={cn("m-0 text-sm font-medium text-foreground")}>
              Define success in measurable terms
            </p>
            <p className={cn("m-0 mt-1 text-xs leading-relaxed text-foreground-muted")}>
              Rank each outcome, choose an optional metric, and add the target
              or evidence source your team will use to track it.
            </p>
          </div>

          <div className={cn("space-y-3")}>
            {draft.map((obj, index) => (
              <div
                className={cn(
                  "rounded-xl border border-border bg-surface p-4 shadow-none",
                )}
                key={index}
              >
                <div className={cn("mb-4 flex items-center justify-between gap-3")}>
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
                  <MainButton
                    ariaLabel={`Remove objective ${index + 1}`}
                    className={cn("size-8 text-foreground-muted hover:text-danger")}
                    onClick={() => removeRow(index)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <Icon name="CloseCircle" size={15} />
                  </MainButton>
                </div>

                <div className={cn("space-y-3")}>
                  <div className={cn("space-y-1.5")}>
                    <label className={cn("text-xs font-medium text-foreground-muted")}>
                      Objective statement
                    </label>
                    <Input
                      className={cn(EDIT_INPUT_CLASS, "w-full")}
                      onChange={(e) => updateRow(index, "text", e.target.value)}
                      placeholder="What outcome must the event achieve?"
                      value={obj.text}
                    />
                  </div>

                  <div className={cn("grid gap-3 sm:grid-cols-[1fr_auto]")}>
                    <div className={cn("space-y-1.5")}>
                      <label className={cn("text-xs font-medium text-foreground-muted")}>
                        Metric
                      </label>
                      <Select
                        onValueChange={(val) =>
                          updateRow(index, "metric", val === "__none__" ? "" : val)
                        }
                        value={obj.metric || undefined}
                      >
                        <SelectTrigger className={cn(EDIT_SELECT_CLASS, "w-full")} size="sm">
                          <SelectValue placeholder="No metric" />
                        </SelectTrigger>
                        <SelectContent>
                          {METRIC_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className={cn("space-y-1.5")}>
                      <label className={cn("text-xs font-medium text-foreground-muted")}>
                        Priority
                      </label>
                      <Select
                        onValueChange={(val) => updateRow(index, "priority", Number(val))}
                        value={String(obj.priority)}
                      >
                        <SelectTrigger className={cn(EDIT_SELECT_CLASS, "w-20")} size="sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PRIORITY_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={String(opt.value)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className={cn("grid gap-3 sm:grid-cols-2")}>
                    <div className={cn("space-y-1.5")}>
                      <label className={cn("text-xs font-medium text-foreground-muted")}>
                        Target
                      </label>
                      <Input
                        className={cn(EDIT_INPUT_CLASS, "w-full")}
                        onChange={(e) => updateRow(index, "target", e.target.value)}
                        placeholder="e.g. 500 leads or 80%"
                        value={obj.target}
                      />
                    </div>
                    <div className={cn("space-y-1.5")}>
                      <label className={cn("text-xs font-medium text-foreground-muted")}>
                        Measurement method
                      </label>
                      <Input
                        className={cn(EDIT_INPUT_CLASS, "w-full")}
                        onChange={(e) =>
                          updateRow(index, "measurementMethod", e.target.value)
                        }
                        placeholder="e.g. CRM export or survey"
                        value={obj.measurementMethod}
                      />
                    </div>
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
