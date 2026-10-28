"use client";

import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import { PACKAGE_DEPENDENCY_STATUS_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import type {
  PackageDependency,
  PackageDependencyStatus,
} from "@eventorch/api/contracts/coordination-commercial";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

interface PackageDependencyHandoffCardProps {
  readonly dependency: PackageDependency;
  readonly outgoing: boolean;
  readonly counterpartName: string;
  readonly ownerName: string | null;
  readonly ownerOptions: readonly PackageMemberOption[];
  readonly canManageOwner: boolean;
  readonly canRecordFulfillment: boolean;
  readonly onAssignOwner: (ownerId: string) => Promise<boolean>;
  readonly onRecordFulfillment: (note: string) => Promise<boolean>;
}

/** Describes and records one package handoff in plain, planner-facing language. */
export function PackageDependencyHandoffCard({
  dependency,
  outgoing,
  counterpartName,
  ownerName,
  ownerOptions,
  canManageOwner,
  canRecordFulfillment,
  onAssignOwner,
  onRecordFulfillment,
}: PackageDependencyHandoffCardProps) {
  const [editingOwner, setEditingOwner] = useState(false);
  const [fulfillmentOpen, setFulfillmentOpen] = useState(false);
  const [fulfillmentNote, setFulfillmentNote] = useState("");
  const [isSavingFulfillment, setIsSavingFulfillment] = useState(false);
  const [isSavingOwner, setIsSavingOwner] = useState(false);

  const isActive = dependency.status === "ACTIVE";
  const isSatisfied = dependency.status === "SATISFIED";
  const statusLabel: Record<PackageDependencyStatus, string> =
    PACKAGE_DEPENDENCY_STATUS_LABELS;
  const activeStatusLabel = dependency.blocking
    ? statusLabel[dependency.status]
    : dependency.status === "ACTIVE"
      ? "Open coordination"
      : statusLabel[dependency.status];

  async function assignOwner(ownerId: string) {
    setIsSavingOwner(true);
    let saved = false;
    try {
      saved = await onAssignOwner(ownerId);
    } finally {
      setIsSavingOwner(false);
    }
    if (saved) setEditingOwner(false);
  }

  async function recordFulfillment() {
    const note = fulfillmentNote.trim();
    if (!note) return;
    setIsSavingFulfillment(true);
    let saved = false;
    try {
      saved = await onRecordFulfillment(note);
    } finally {
      setIsSavingFulfillment(false);
    }
    if (saved) {
      setFulfillmentOpen(false);
      setFulfillmentNote("");
    }
  }

  return (
    <article className="min-w-0 rounded-md border border-border bg-surface p-2.5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="m-0 min-w-0 break-words text-xs font-medium text-foreground">
          {dependency.blocking
            ? outgoing
              ? `Before: ${counterpartName}`
              : `From: ${counterpartName}`
            : `Related: ${counterpartName}`}
        </p>
        <StatusPill
          className="h-5 shrink-0 px-1.5 py-0 text-xs font-normal"
          variant={
            dependency.status === "ACTIVE"
              ? "warning"
              : dependency.status === "SATISFIED"
                ? "success"
                : "secondary"
          }
        >
          {activeStatusLabel}
        </StatusPill>
      </div>

      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-foreground-muted">
          Details
        </summary>
        <p className="m-0 mt-1 break-words leading-relaxed text-foreground">
          {dependency.reason?.trim() || "No handoff details were recorded."}
        </p>
      </details>

      {dependency.blocking ? (
        <div className="mt-2">
          <div className="flex min-w-0 items-center gap-1 text-xs">
            <span className="shrink-0 text-foreground-muted">Owner:</span>
            <span className="min-w-0 truncate text-foreground">
              {ownerName ?? "Not assigned"}
            </span>
            {isActive &&
            outgoing &&
            canManageOwner &&
            ownerOptions.length > 0 ? (
              <ActionButton
                type="button"
                className="ml-auto shrink-0 px-1 text-xs font-normal"
                isDisabled={isSavingOwner}
                size="sm"
                variant="ghost"
                onClick={() => setEditingOwner((current) => !current)}
              >
                {editingOwner ? "Cancel" : ownerName ? "Change" : "Assign"}
              </ActionButton>
            ) : isActive && outgoing && canManageOwner ? (
              <span className="ml-auto shrink-0 text-xs text-foreground-muted">
                No eligible owner
              </span>
            ) : null}
          </div>

          {editingOwner && isActive && outgoing && canManageOwner ? (
            <FormControl className="mt-2">
              <FormControlLabel htmlFor={`handoff-owner-${dependency.id}`}>
                Choose an owner
              </FormControlLabel>
              <SelectControl
                disabled={isSavingOwner}
                value={dependency.ownerPackageMemberId ?? undefined}
                onValueChange={(value) => void assignOwner(value)}
              >
                <SelectControlTrigger
                  className="h-8 text-xs"
                  id={`handoff-owner-${dependency.id}`}
                >
                  <SelectControlValue placeholder="Select an owner" />
                </SelectControlTrigger>
                <SelectControlContent>
                  {ownerOptions.map((option) => (
                    <SelectControlItem
                      key={option.packageMemberId}
                      value={option.packageMemberId}
                    >
                      {option.name}
                    </SelectControlItem>
                  ))}
                </SelectControlContent>
              </SelectControl>
            </FormControl>
          ) : null}
        </div>
      ) : null}

      {isActive &&
      outgoing &&
      canRecordFulfillment &&
      dependency.blocking &&
      dependency.ownerPackageMemberId ? (
        <div className="mt-2 flex justify-end">
          <ActionButton
            type="button"
            className="px-2 text-xs font-normal"
            size="sm"
            variant="outline"
            onClick={() => {
              setFulfillmentNote("");
              setFulfillmentOpen(true);
            }}
          >
            Record fulfilled
          </ActionButton>
        </div>
      ) : null}

      {isSatisfied ? (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-foreground-muted">
            Fulfillment note
          </summary>
          <p className="m-0 mt-1 break-words leading-relaxed text-foreground">
            {dependency.fulfillmentNote?.trim() ||
              "No note was recorded when this handoff was marked fulfilled."}
          </p>
        </details>
      ) : null}

      <AppDialog
        className="sm:max-w-lg"
        description={`Briefly describe what was handed over to ${counterpartName}.`}
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              isDisabled={isSavingFulfillment}
              variant="ghost"
              onClick={() => setFulfillmentOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={!fulfillmentNote.trim() || isSavingFulfillment}
              isLoading={isSavingFulfillment}
              onClick={() => void recordFulfillment()}
            >
              Record fulfillment
            </ActionButton>
          </div>
        }
        open={fulfillmentOpen}
        title="Confirm handoff fulfillment"
        onOpenChange={(open) => {
          if (!open && !isSavingFulfillment) setFulfillmentOpen(false);
        }}
      >
        <div className="space-y-4">
          <InlineNotice title="Planner-recorded confirmation" tone="info">
            This records the planner’s confirmation for the timeline. It does
            not automatically verify the work itself.
          </InlineNotice>
          <FormControl>
            <FormControlLabel htmlFor={`fulfillment-note-${dependency.id}`}>
              What was handed over?
            </FormControlLabel>
            <TextAreaInput
              autoFocus
              className="min-h-24"
              id={`fulfillment-note-${dependency.id}`}
              maxLength={1000}
              placeholder="Describe the completed handoff."
              value={fulfillmentNote}
              onChange={(event) => setFulfillmentNote(event.target.value)}
            />
            <p className="m-0 text-xs text-foreground-muted">
              {fulfillmentNote.length}/1000 characters
            </p>
          </FormControl>
        </div>
      </AppDialog>
    </article>
  );
}
