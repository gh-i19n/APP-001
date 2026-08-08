"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { useEffect, useState } from "react";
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
import { ObjectiveRow } from "./objective-row";

interface ObjectivesEditorProps {
  readonly planId: string;
  readonly eventId?: string;
  readonly readOnly?: boolean;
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
}: ObjectivesEditorProps) {
  const { data: objectives } = useObjectives(planId);
  const saveMutation = useSaveObjectivesMutation(planId, eventId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftRow[]>([]);

  useEffect(() => {
    if (!readOnly) return;
    setEditing(false);
    setDraft([]);
  }, [readOnly]);

  const items = editing
    ? draft
    : (objectives ?? []).map((o: ObjectiveDto) => ({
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
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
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
        setEditing(false);
        setDraft([]);
      },
    });
  }

  const hasItems = items.length > 0;
  const hasPersistedObjectives = (objectives?.length ?? 0) > 0;

  return (
    <div>
      {editing || hasPersistedObjectives ? (
        <div className={cn("mb-3 flex items-center gap-2")}>
        {hasPersistedObjectives ? (
          <span className={cn("text-sm font-medium text-foreground-muted")}>
            Current objectives
          </span>
        ) : null}
        {readOnly ? null : editing ? (
          <>
            <MainButton
              className={cn("ml-auto text-xs")}
              onClick={addRow}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Icon name="Plus" size={12} />
              Add
            </MainButton>
            <MainButton
              className={cn("text-xs font-medium text-primary hover:text-primary")}
              isDisabled={saveMutation.isPending}
              onClick={handleSave}
              size="sm"
              type="button"
              variant="ghost"
            >
              {saveMutation.isPending ? "Saving…" : "Save"}
            </MainButton>
            <MainButton
              className={cn("text-xs")}
              onClick={cancelEditing}
              size="sm"
              type="button"
              variant="ghost"
            >
              Cancel
            </MainButton>
          </>
        ) : hasItems ? (
          <MainButton
            className={cn("ml-auto text-xs")}
            onClick={startEditing}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Icon name="Pencil" size={12} />
            Edit
          </MainButton>
        ) : null}
        </div>
      ) : null}

      {!hasItems && !editing ? (
        <div className={cn("py-6 text-center text-sm text-foreground-muted")}>
          No objectives yet — these come from the confirmed Brief
          Understanding.
          {!readOnly ? (
            <div className={cn("mt-3")}>
              <MainButton
                onClick={startEditing}
                size="sm"
                type="button"
                variant="primary"
              >
                Add an objective manually
              </MainButton>
            </div>
          ) : null}
        </div>
      ) : (
        <ol className={cn("m-0 grid divide-y divide-border p-0")}>
          {items.map((obj: DraftRow, index: number) => (
            <li
              className={cn("grid gap-3 py-4 sm:grid-cols-12")}
              key={index}
            >
              <span className={cn("font-mono text-xs tracking-wider text-foreground-muted sm:col-span-1")}>
                {(index + 1).toString().padStart(2, "0")}
              </span>
              {editing ? (
                <div className={cn("flex min-w-0 flex-col gap-2 sm:col-span-11")}>
                  {/* Line 1: the objective statement takes the full width, with
                      the priority select and delete kept compact beside it so
                      the text isn't squeezed by two dropdowns in a narrow rail. */}
                  <div className={cn("flex items-center gap-2")}>
                    <Input
                      className={cn(EDIT_INPUT_CLASS, "flex-1")}
                      onChange={(e) => updateRow(index, "text", e.target.value)}
                      placeholder="Objective text"
                      value={obj.text}
                    />
                    <Select
                      onValueChange={(val) =>
                        updateRow(index, "priority", Number(val))
                      }
                      value={String(obj.priority)}
                    >
                      <SelectTrigger
                        className={cn(EDIT_SELECT_CLASS, "w-16")}
                        size="sm"
                      >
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
                    <MainButton
                      className={cn("size-8 shrink-0")}
                      onClick={() => removeRow(index)}
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <Icon name="CloseCircle" size={14} />
                    </MainButton>
                  </div>
                  {/* Line 2: metric select gets its own full-width line rather
                      than fighting the objective text for space. */}
                  <Select
                    onValueChange={(val) =>
                      updateRow(index, "metric", val === "__none__" ? "" : val)
                    }
                    value={obj.metric || undefined}
                  >
                    <SelectTrigger
                      className={cn(EDIT_SELECT_CLASS, "w-full")}
                      size="sm"
                    >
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
                  {/* Line 3: the two measurement fields share a row. */}
                  <div className={cn("flex items-center gap-2")}>
                    <Input
                      className={cn(EDIT_INPUT_CLASS, "flex-1")}
                      onChange={(e) =>
                        updateRow(index, "target", e.target.value)
                      }
                      placeholder="Target (e.g. 500 leads)"
                      value={obj.target}
                    />
                    <Input
                      className={cn(EDIT_INPUT_CLASS, "flex-1")}
                      onChange={(e) =>
                        updateRow(index, "measurementMethod", e.target.value)
                      }
                      placeholder="How it's measured (e.g. CRM export)"
                      value={obj.measurementMethod}
                    />
                  </div>
                </div>
              ) : (
                // Read-only objectives share the exact row shape used by the
                // AI draft preview (ObjectiveRow), so a drafted objective and
                // an applied one are visually the same thing.
                <ObjectiveRow
                  className={cn("sm:col-span-11")}
                  measurementMethod={obj.measurementMethod}
                  metric={obj.metric}
                  priority={obj.priority}
                  target={obj.target}
                  text={obj.text}
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
