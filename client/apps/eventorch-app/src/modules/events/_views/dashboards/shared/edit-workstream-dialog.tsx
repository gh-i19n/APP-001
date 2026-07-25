"use client";

import { useEffect, useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eventorch/ui/components/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import type { EventTeamMemberResponse } from "../../../types/corporate-planning";

export interface WorkstreamEditValues {
  readonly name: string;
  readonly description: string;
  readonly ownerRole: string;
  readonly leadTeamMemberId: string | null;
}

export interface WorkstreamOption {
  readonly id: string;
  readonly name: string;
}

interface EditWorkstreamDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initialValues: WorkstreamEditValues;
  readonly serviceCount: number;
  readonly responsibilityCount?: number;
  readonly otherWorkstreams: readonly WorkstreamOption[];
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly onSave: (values: WorkstreamEditValues) => void;
  readonly onRemove: (moveToWorkstreamId: string | null) => void;
  readonly saving?: boolean;
  readonly removing?: boolean;
}

export function EditWorkstreamDialog({
  open,
  onOpenChange,
  initialValues,
  serviceCount,
  responsibilityCount = 0,
  otherWorkstreams,
  teamMembers,
  onSave,
  onRemove,
  saving = false,
  removing = false,
}: EditWorkstreamDialogProps) {
  const [values, setValues] = useState<WorkstreamEditValues>(initialValues);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [moveToId, setMoveToId] = useState<string>("");

  useEffect(() => {
    if (open) {
      setValues(initialValues);
      setConfirmOpen(false);
      setMoveToId("");
    }
  }, [open, initialValues]);

  function set(patch: Partial<WorkstreamEditValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  function handleConfirmRemove() {
    setConfirmOpen(false);
    onRemove(moveToId || null);
  }

  const canSave = values.name.trim().length > 0;
  const hasServices = serviceCount > 0;
  const hasResponsibilities = responsibilityCount > 0;
  const hasChildren = hasServices || hasResponsibilities;

  const planningMembers = teamMembers.filter((m) => m.layer === "PLANNING");

  return (
    <>
      <AppDialog
        open={open && !confirmOpen}
        onOpenChange={onOpenChange}
        title="Edit workstream"
        className="max-w-lg!"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="destructiveOutline"
              onClick={() => setConfirmOpen(true)}
              disabled={saving || removing}
            >
              {removing ? "Removing…" : "Remove workstream"}
            </Button>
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
                disabled={!canSave || saving || removing}
              >
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <label
              className="text-xs font-medium text-ink-4 uppercase tracking-widest"
              htmlFor="ws-name"
            >
              Name
            </label>
            <Input
              id="ws-name"
              value={values.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Workstream name"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>

          <div className="grid gap-1.5">
            <label
              className="text-xs font-medium text-ink-4 uppercase tracking-widest"
              htmlFor="ws-owner"
            >
              Owner role
            </label>
            <Input
              id="ws-owner"
              value={values.ownerRole}
              onChange={(e) => set({ ownerRole: e.target.value })}
              placeholder="e.g. Venue Manager"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Lead
            </label>
            <Select
              value={values.leadTeamMemberId ?? "__none__"}
              onValueChange={(v) =>
                set({ leadTeamMemberId: v === "__none__" ? null : v })
              }
            >
              <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                <SelectValue placeholder="No lead assigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  <span className="text-ink-4">No lead assigned</span>
                </SelectItem>
                {planningMembers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    <span className="flex items-center gap-2">
                      <span className="grid place-items-center w-5 h-5 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
                        {m.initials}
                      </span>
                      {m.name}
                      {m.role ? (
                        <span className="text-ink-4 text-xs">· {m.role}</span>
                      ) : null}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {planningMembers.length === 0 && (
              <p className="text-xs text-ink-4 mt-0.5">
                Add planning team members in the Team tab to assign a lead.
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <label
              className="text-xs font-medium text-ink-4 uppercase tracking-widest"
              htmlFor="ws-description"
            >
              Description
            </label>
            <Textarea
              id="ws-description"
              value={values.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="What this workstream covers…"
              rows={3}
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5 resize-none"
            />
          </div>
        </div>
      </AppDialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="bg-paper border-rule sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-ink text-2xl font-medium leading-tight">
              Remove &ldquo;{initialValues.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-ink-3 text-sm leading-relaxed">
              {hasChildren ? (
                <>
                  This workstream has{" "}
                  <span className="font-medium text-ink">
                    {serviceCount} {serviceCount === 1 ? "service" : "services"}
                  </span>
                  {" and "}
                  <span className="font-medium text-ink">
                    {responsibilityCount}{" "}
                    {responsibilityCount === 1
                      ? "responsibility"
                      : "responsibilities"}
                  </span>
                  . Moving transfers both. Removing without a destination leaves
                  services unassigned and removes the responsibilities.
                </>
              ) : (
                "This workstream has no services or responsibilities. It will be removed from the plan."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {hasChildren && otherWorkstreams.length > 0 && (
            <div className="grid gap-1.5 py-1">
              <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
                Move work to
              </label>
              <Select value={moveToId} onValueChange={setMoveToId}>
                <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                  <SelectValue placeholder="Leave unassigned" />
                </SelectTrigger>
                <SelectContent>
                  {otherWorkstreams.map((ws) => (
                    <SelectItem key={ws.id} value={ws.id}>
                      {ws.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel
              className="bg-transparent border-rule text-ink hover:bg-paper-2"
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-risk text-white hover:bg-risk/90"
              onClick={handleConfirmRemove}
            >
              {moveToId ? "Move & remove" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
