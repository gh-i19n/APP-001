"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { EventTeamMemberResponse } from "../../../types/corporate-planning";
import type { ServiceCoordinationWorkspaceDto } from "../../../types/collaboration";

interface ServiceCoordinationOverviewProps {
  readonly workspace: ServiceCoordinationWorkspaceDto;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly assigning?: boolean;
  readonly onAssignOwner: (teamMemberId: string | null) => void;
}

export function ServiceCoordinationOverview({
  workspace,
  teamMembers,
  assigning = false,
  onAssignOwner,
}: ServiceCoordinationOverviewProps) {
  return (
    <section className="grid gap-4 rounded-xl border border-rule bg-eo-card p-5 md:grid-cols-[minmax(0,1fr)_auto]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Service coordination
        </p>
        <h1 className="mt-1 font-serif text-xl font-semibold text-ink">
          {workspace.serviceName}
        </h1>
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-ink-4">
          <span className="flex items-center gap-1.5">
            <Icon name="CheckCircle" size={14} />
            {workspace.taskProgressPercent}% task completion
          </span>
          <span>
            {workspace.tasks.length} assigned task
            {workspace.tasks.length === 1 ? "" : "s"}
          </span>
          <span>
            {workspace.lifecycleStatus.replaceAll("_", " ").toLowerCase()}
          </span>
        </div>
      </div>

      <div className="min-w-56">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-ink-5">
          Service owner
        </label>
        <Select
          disabled={assigning}
          onValueChange={(value) =>
            onAssignOwner(value === "__none__" ? null : value)
          }
          value={workspace.assignedTeamMemberId ?? "__none__"}
        >
          <SelectTrigger className="w-full bg-paper">
            <SelectValue placeholder="Assign an owner" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">Unassigned</SelectItem>
            {teamMembers
              .filter((member) => member.userId)
              .map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
    </section>
  );
}
