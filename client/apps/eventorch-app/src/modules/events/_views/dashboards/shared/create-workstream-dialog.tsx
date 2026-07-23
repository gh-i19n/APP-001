"use client";

import { useEffect, useState } from "react";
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
import type { EventTeamMemberResponse } from "../../../types/corporate-planning";

export interface CreateWorkstreamValues {
  readonly name: string;
  readonly description: string;
  readonly ownerRole: string;
  readonly priority: string;
  readonly leadTeamMemberId: string | null;
}

interface CreateWorkstreamDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly saving?: boolean;
  readonly mode?: "delivery" | "service";
  readonly onCreate: (values: CreateWorkstreamValues) => void;
}

const emptyValues: CreateWorkstreamValues = {
  name: "",
  description: "",
  ownerRole: "",
  priority: "MEDIUM",
  leadTeamMemberId: null,
};

/** Creates either a neutral delivery lane or a Services-specific provider lane. */
export function CreateWorkstreamDialog({
  open,
  onOpenChange,
  teamMembers,
  saving = false,
  mode = "delivery",
  onCreate,
}: CreateWorkstreamDialogProps) {
  const [values, setValues] = useState<CreateWorkstreamValues>(emptyValues);

  useEffect(() => {
    if (open) {
      setValues(emptyValues);
    }
  }, [open]);

  /** Applies a partial field update while preserving the rest of the draft. */
  function set(patch: Partial<CreateWorkstreamValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  const canCreate = values.name.trim().length > 0;
  const planningMembers = teamMembers.filter((member) => member.layer === "PLANNING");

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "service" ? "New service workstream" : "New workstream"}
      className="max-w-lg!"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => onCreate(values)}
            disabled={!canCreate || saving}
          >
            {saving
              ? "Creating..."
              : mode === "service"
                ? "Create service workstream"
                : "Create workstream"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 py-2">
        <div className="grid gap-1.5">
          <label
            className="text-xs font-medium uppercase tracking-widest text-ink-4"
            htmlFor="new-ws-name"
          >
            Name
          </label>
          <Input
            id="new-ws-name"
            value={values.name}
            onChange={(event) => set({ name: event.target.value })}
            placeholder="e.g. Travel, Accommodation & Transport"
            className="border-rule bg-eo-card text-ink placeholder:text-ink-5"
          />
        </div>

        <div className="grid gap-1.5">
          <label
            className="text-xs font-medium uppercase tracking-widest text-ink-4"
            htmlFor="new-ws-owner"
          >
            Owner role
          </label>
          <Input
            id="new-ws-owner"
            value={values.ownerRole}
            onChange={(event) => set({ ownerRole: event.target.value })}
            placeholder="e.g. Logistics Coordinator"
            className="border-rule bg-eo-card text-ink placeholder:text-ink-5"
          />
        </div>

        <div className="grid gap-1.5">
          <label className="text-xs font-medium uppercase tracking-widest text-ink-4">
            Priority
          </label>
          <Select
            value={values.priority}
            onValueChange={(priority) => set({ priority })}
          >
            <SelectTrigger className="w-full border-rule bg-eo-card text-ink">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CRITICAL">Critical</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="MEDIUM">Medium</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1.5">
          <label className="text-xs font-medium uppercase tracking-widest text-ink-4">
            Lead
          </label>
          <Select
            value={values.leadTeamMemberId ?? "__none__"}
            onValueChange={(value) =>
              set({ leadTeamMemberId: value === "__none__" ? null : value })
            }
          >
            <SelectTrigger className="w-full border-rule bg-eo-card text-ink">
              <SelectValue placeholder="No lead assigned" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">
                <span className="text-ink-4">No lead assigned</span>
              </SelectItem>
              {planningMembers.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1.5">
          <label
            className="text-xs font-medium uppercase tracking-widest text-ink-4"
            htmlFor="new-ws-description"
          >
            Description
          </label>
          <Textarea
            id="new-ws-description"
            value={values.description}
            onChange={(event) => set({ description: event.target.value })}
            placeholder={
              mode === "service"
                ? "Which external provider services belong here..."
                : "What delivery outcome does this workstream own..."
            }
            rows={3}
            className="resize-none border-rule bg-eo-card text-ink placeholder:text-ink-5"
          />
        </div>
      </div>
    </AppDialog>
  );
}
