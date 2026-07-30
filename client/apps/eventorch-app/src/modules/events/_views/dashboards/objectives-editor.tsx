"use client";

import { useEffect, useState } from "react";
import { Input } from "@eventorch/ui/components/input";
import { MainButton } from "@eventorch/ui/lib/button";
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

const PRIORITY_TONE: Record<number, string> = {
  1: "bg-accent-tint text-accent-ink",
  2: "bg-accent-tint/70 text-accent-ink",
  3: "bg-rule text-ink-4",
  4: "bg-rule text-ink-5",
  5: "bg-rule/50 text-ink-5",
};

interface DraftRow {
  text: string;
  metric: string;
  target: string;
  measurementMethod: string;
  priority: number;
}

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

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-mono tracking-widest uppercase text-ink-4">
          Objectives
        </span>
        {readOnly ? null : !editing ? (
          <MainButton
            className="text-xs ml-auto"
            onClick={startEditing}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Icon name="Edit" size={12} />
            Edit
          </MainButton>
        ) : (
          <>
            <MainButton
              className="text-xs ml-auto"
              onClick={addRow}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Icon name="Plus" size={12} />
              Add
            </MainButton>
            <MainButton
              className="text-xs font-medium text-accent hover:text-accent-ink"
              isDisabled={saveMutation.isPending}
              onClick={handleSave}
              size="sm"
              type="button"
              variant="ghost"
            >
              {saveMutation.isPending ? "Saving…" : "Save"}
            </MainButton>
            <MainButton
              className="text-xs"
              onClick={cancelEditing}
              size="sm"
              type="button"
              variant="ghost"
            >
              Cancel
            </MainButton>
          </>
        )}
      </div>

      {!hasItems && !editing ? (
        <div className="py-6 text-center text-sm text-ink-4">
          No objectives yet — these come from the confirmed Brief
          Understanding.
          {!readOnly ? (
            <div className="mt-3">
              <MainButton
                onClick={startEditing}
                size="sm"
                type="button"
                variant="outline"
              >
                Add an objective manually
              </MainButton>
            </div>
          ) : null}
        </div>
      ) : (
        <ol className="grid border-t border-b border-rule m-0 p-0">
          {items.map((obj: DraftRow, index: number) => (
            <li
              className="flex items-baseline gap-4 border-t border-rule py-4 first:border-t-0"
              key={index}
            >
              <span className="w-14 shrink-0 font-mono text-xs tracking-wider text-ink-5">
                {(index + 1).toString().padStart(2, "0")}
              </span>
              {editing ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Input
                      className="flex-1 h-10 min-w-0 rounded-md border border-rule bg-paper-2 px-3 py-2 text-sm text-ink placeholder:text-ink-5 shadow-none"
                      onChange={(e) => updateRow(index, "text", e.target.value)}
                      placeholder="Objective text"
                      value={obj.text}
                    />
                    <Select
                      onValueChange={(val) =>
                        updateRow(
                          index,
                          "metric",
                          val === "__none__" ? "" : val,
                        )
                      }
                      value={obj.metric || undefined}
                    >
                      <SelectTrigger className="w-40 h-10 rounded-md border border-rule bg-paper-2 px-2 text-xs text-ink shadow-none">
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
                    <Select
                      onValueChange={(val) =>
                        updateRow(index, "priority", Number(val))
                      }
                      value={String(obj.priority)}
                    >
                      <SelectTrigger className="w-20 h-10 rounded-md border border-rule bg-paper-2 px-2 text-xs text-ink shadow-none">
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
                      className="shrink-0"
                      onClick={() => removeRow(index)}
                      size="icon"
                      type="button"
                      variant="ghost"
                    >
                      <Icon name="CloseCircle" size={14} />
                    </MainButton>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      className="flex-1 h-9 min-w-0 rounded-md border border-rule bg-paper-2 px-3 py-2 text-xs text-ink placeholder:text-ink-5 shadow-none"
                      onChange={(e) =>
                        updateRow(index, "target", e.target.value)
                      }
                      placeholder="Target (e.g. 500 leads)"
                      value={obj.target}
                    />
                    <Input
                      className="flex-1 h-9 min-w-0 rounded-md border border-rule bg-paper-2 px-3 py-2 text-xs text-ink placeholder:text-ink-5 shadow-none"
                      onChange={(e) =>
                        updateRow(index, "measurementMethod", e.target.value)
                      }
                      placeholder="How it's measured (e.g. CRM export)"
                      value={obj.measurementMethod}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`shrink-0 inline-flex items-center justify-center w-7 h-5 rounded-sm text-xs font-mono font-medium ${PRIORITY_TONE[obj.priority] ?? "bg-rule text-ink-5"}`}
                  >
                    P{obj.priority}
                  </span>
                  <span className="flex-1 text-sm leading-normal text-ink-2 min-w-0">
                    {obj.text}
                  </span>
                  {obj.metric ? (
                    <span className="shrink-0 inline-flex items-center h-5 px-1.5 rounded-sm text-xs font-mono text-ink-4 bg-rule/60">
                      {obj.metric}
                    </span>
                  ) : null}
                  {obj.target ? (
                    <span className="shrink-0 inline-flex items-center h-5 px-1.5 rounded-sm text-xs font-mono text-accent-ink bg-accent-tint">
                      {obj.target}
                    </span>
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
