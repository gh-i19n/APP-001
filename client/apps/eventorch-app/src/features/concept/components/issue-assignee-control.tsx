"use client";

import type { InternalAssignee } from "@/features/concept/types/resolution-engine-types";
import { feedback } from "@/infrastructure/services/feedback";
import { MemberAvatar } from "@eventorch/ui/components/member-avatar";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { useState } from "react";

const UNASSIGNED = "unassigned";

export interface IssueAssigneeControlProps {
  readonly assignees: readonly InternalAssignee[];
  readonly value?: string | null;
  readonly disabled?: boolean;
  readonly onValueChange: (assigneeId: string | null) => Promise<unknown>;
  readonly onClose: () => void;
}

/**
 * Small inline control for assigning an open planning item to an internal
 * teammate. Shows the currently-assigned person (if any) as a badge, then a
 * full-width dropdown. The parent dialog provides the close control.
 */
export function IssueAssigneeControl({
  assignees,
  value,
  disabled = false,
  onValueChange,
  onClose,
}: IssueAssigneeControlProps) {
  const [saving, setSaving] = useState(false);
  const selected = assignees.find((assignee) => assignee.id === value);

  return (
    <div className="w-full" onClick={(event) => event.stopPropagation()}>
      <div className="flex flex-wrap items-center gap-2">
        {selected ? (
          <StatusPill variant="outline" className="gap-1 px-2 py-1 text-xs">
            <MemberAvatar
              className="size-5"
              decorative
              fallbackClassName="bg-primary-subtle text-primary text-xs"
              name={`${selected.firstName} ${selected.lastName}`}
            />
            {selected.firstName} {selected.lastName}
          </StatusPill>
        ) : null}
      </div>
      <div className="mt-2 w-full">
        <SelectControl
          value={value ?? UNASSIGNED}
          disabled={disabled || saving}
          onValueChange={(nextValue) => {
            setSaving(true);
            void onValueChange(nextValue === UNASSIGNED ? null : nextValue)
              .then(() => {
                feedback.success("Question owner updated");
                onClose();
              })
              .catch((error) =>
                feedback.error(error, "Could not update the owner. Try again."),
              )
              .finally(() => setSaving(false));
          }}
        >
          <SelectControlTrigger
            aria-label="Assign internally"
            className="w-full border-border bg-surface text-sm shadow-none"
          >
            <SelectControlValue placeholder="Assign internally" />
          </SelectControlTrigger>
          <SelectControlContent>
            <SelectControlItem value={UNASSIGNED}>Unassigned</SelectControlItem>
            {assignees.map((assignee) => (
              <SelectControlItem key={assignee.id} value={assignee.id}>
                {assignee.firstName} {assignee.lastName}
              </SelectControlItem>
            ))}
          </SelectControlContent>
        </SelectControl>
      </div>
    </div>
  );
}
