'use client';

import { Avatar, AvatarFallback } from '@eventorch/ui/components/avatar';
import { Badge } from '@eventorch/ui/components/badge';
import { MainButton } from '@eventorch/ui/lib/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { formatInitials } from '@eventorch/ui/lib/utils';
import { feedback } from '@/lib/tools/feedback';
import { useState } from 'react';
import type { InternalAssignee } from './resolution-engine-types';

const UNASSIGNED = 'unassigned';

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
 * dropdown of assignees plus a close button to dismiss the control without
 * changing the assignment.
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
    <div
      className="w-full"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="flex flex-wrap items-center gap-2">
        {selected ? (
          <Badge variant="outline" className="gap-1 px-2 py-1 text-xs">
            <Avatar className="size-5">
              <AvatarFallback className="bg-primary-subtle text-primary text-xs">
                {formatInitials(`${selected.firstName} ${selected.lastName}`)}
              </AvatarFallback>
            </Avatar>
            {selected.firstName} {selected.lastName}
          </Badge>
        ) : null}
      </div>
      <div className="mt-2 flex w-full items-center gap-2">
        <Select
          value={value ?? UNASSIGNED}
          disabled={disabled || saving}
          onValueChange={(nextValue) => {
            setSaving(true);
            void onValueChange(nextValue === UNASSIGNED ? null : nextValue)
              .then(() => {
                feedback.success('Question owner updated');
                onClose();
              })
              .catch((error) => feedback.error(error, 'Could not update the owner. Try again.'))
              .finally(() => setSaving(false));
          }}
        >
          <SelectTrigger
            aria-label="Assign internally"
            className="h-8 min-w-0 flex-1 border-border bg-surface text-xs shadow-none"
          >
            <SelectValue placeholder="Assign internally" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
            {assignees.map((assignee) => (
              <SelectItem key={assignee.id} value={assignee.id}>
                {assignee.firstName} {assignee.lastName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <MainButton
          type="button"
          variant="ghost"
          size="icon"
          isIconOnly
          ariaLabel="Close assignment"
          icon={<Icon name="CloseCircle" size={14} />}
          onClick={onClose}
          className="size-8 shrink-0 rounded-md text-foreground-muted shadow-none hover:bg-surface-subtle hover:text-foreground"
        />
      </div>
    </div>
  );
}
