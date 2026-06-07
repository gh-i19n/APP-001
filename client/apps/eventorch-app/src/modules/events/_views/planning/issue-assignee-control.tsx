'use client';

import { Avatar, AvatarFallback } from '@eventorch/ui/components/avatar';
import { Badge } from '@eventorch/ui/components/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { formatInitials } from '@eventorch/ui/lib/utils';
import type { InternalAssignee } from './resolution-engine-types';

const UNASSIGNED = 'unassigned';

export interface IssueAssigneeControlProps {
  readonly assignees: readonly InternalAssignee[];
  readonly value?: string | null;
  readonly disabled?: boolean;
  readonly onValueChange: (assigneeId: string | null) => void;
  readonly onClose: () => void;
}

export function IssueAssigneeControl({
  assignees,
  value,
  disabled = false,
  onValueChange,
  onClose,
}: IssueAssigneeControlProps) {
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
              <AvatarFallback className="bg-accent-tint text-accent text-xs">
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
          disabled={disabled}
          onValueChange={(nextValue) => {
            onValueChange(nextValue === UNASSIGNED ? null : nextValue);
            onClose();
          }}
        >
          <SelectTrigger
            aria-label="Assign internally"
            className="h-8 min-w-0 flex-1 border-rule bg-paper text-xs shadow-none"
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
        <button
          type="button"
          aria-label="Close assignment"
          onClick={onClose}
          className="grid size-8 shrink-0 place-items-center rounded-md text-ink-4 transition-colors hover:bg-paper-2 hover:text-ink"
        >
          <Icon name="X" size={14} />
        </button>
      </div>
    </div>
  );
}
