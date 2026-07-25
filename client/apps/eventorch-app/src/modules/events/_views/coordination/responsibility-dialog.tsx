"use client";

import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@eventorch/ui/components/alert-dialog";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type { EventorchResponsibility } from "../dashboards/shared/design-types";

export interface ResponsibilityValues {
  readonly title: string;
  readonly description: string;
  readonly suggestedOwnerRole: string;
  readonly priority: string;
  readonly status: string;
  readonly assignedTeamMemberId: string | null;
}

interface ResponsibilityDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly workstreamName: string;
  readonly responsibility?: EventorchResponsibility | null;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly saving?: boolean;
  readonly removing?: boolean;
  readonly onSave: (values: ResponsibilityValues) => void;
  readonly onRemove?: () => void;
}

/** Builds the editable form state for a new or existing responsibility. */
function valuesFor(
  responsibility?: EventorchResponsibility | null,
): ResponsibilityValues {
  return {
    title: responsibility?.title ?? "",
    description: responsibility?.description ?? "",
    suggestedOwnerRole: responsibility?.suggestedOwnerRole ?? "",
    priority: responsibility?.priority ?? "MEDIUM",
    status: responsibility?.status ?? "OPEN",
    assignedTeamMemberId: responsibility?.assignedMember?.id ?? null,
  };
}

/** Adds or edits internal responsibility scope without exposing service fields. */
export function ResponsibilityDialog({
  open,
  onOpenChange,
  workstreamName,
  responsibility,
  teamMembers,
  saving = false,
  removing = false,
  onSave,
  onRemove,
}: ResponsibilityDialogProps) {
  const [values, setValues] = useState<ResponsibilityValues>(() =>
    valuesFor(responsibility),
  );
  const editing = Boolean(responsibility);

  useEffect(() => {
    if (open) setValues(valuesFor(responsibility));
  }, [open, responsibility]);

  /** Applies one or more form-field changes to the current draft. */
  function set(patch: Partial<ResponsibilityValues>) {
    setValues((current) => ({ ...current, ...patch }));
  }

  const assignableMembers = teamMembers.filter(
    (member) => member.layer === "PLANNING" && member.userId !== null,
  );

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit responsibility" : "Add responsibility"}
      className="max-w-lg!"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div>
            {editing && onRemove ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="ghost" disabled={removing}>
                    Remove
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove responsibility?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This removes the internal responsibility. The workstream
                      and its external services will remain unchanged.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={onRemove}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Remove responsibility
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving || removing}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => onSave(values)}
              disabled={!values.title.trim() || saving || removing}
            >
              {saving ? "Saving..." : editing ? "Save changes" : "Add"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 py-2">
        <p className="text-xs text-ink-4">{workstreamName}</p>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-ink-4" htmlFor="responsibility-title">
            Responsibility
          </label>
          <Input
            id="responsibility-title"
            value={values.title}
            onChange={(event) => set({ title: event.target.value })}
            placeholder="What must the internal team ensure happens?"
          />
        </div>

        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-ink-4" htmlFor="responsibility-description">
            Scope
          </label>
          <Textarea
            id="responsibility-description"
            value={values.description}
            onChange={(event) => set({ description: event.target.value })}
            placeholder="Define the outcome, boundaries, and important context."
            rows={4}
            className="resize-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4" htmlFor="responsibility-role">
              Suggested role
            </label>
            <Input
              id="responsibility-role"
              value={values.suggestedOwnerRole}
              onChange={(event) =>
                set({ suggestedOwnerRole: event.target.value })
              }
              placeholder="e.g. Logistics Coordinator"
            />
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4">Priority</label>
            <Select
              value={values.priority}
              onValueChange={(priority) => set({ priority })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LOW">Low</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="HIGH">High</SelectItem>
                <SelectItem value="CRITICAL">Critical</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4">Assignee</label>
            <Select
              value={values.assignedTeamMemberId ?? "__none__"}
              onValueChange={(value) =>
                set({
                  assignedTeamMemberId: value === "__none__" ? null : value,
                })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Not assigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Not assigned</SelectItem>
                {assignableMembers.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4">Status</label>
            <Select
              value={values.status}
              onValueChange={(status) => set({ status })}
              disabled={!editing}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="IN_PROGRESS">In progress</SelectItem>
                <SelectItem value="BLOCKED">Blocked</SelectItem>
                <SelectItem value="DONE">Done</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    </AppDialog>
  );
}
