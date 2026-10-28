"use client";

import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useEffect, useState } from "react";

interface ClientGovernanceDialogProperties {
  readonly open: boolean;
  readonly contactName: string;
  readonly sending: boolean;
  /**
   * When set, the request title is fixed (rendered as static text) instead
   * of a free-text field — used for standardized request types like
   * concept approval, where the title is always the same and shouldn't be
   * typed out by the planner each time.
   */
  readonly fixedTitle?: string;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (values: {
    readonly title: string;
    readonly description: string;
    readonly dueDate: string | null;
  }) => void;
}

export function ClientGovernanceDialog({
  open,
  contactName,
  sending,
  fixedTitle,
  onOpenChange,
  onSubmit,
}: ClientGovernanceDialogProperties) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    if (!open) {
      setTitle("");
      setDescription("");
      setDueDate("");
    }
  }, [open]);

  const effectiveTitle = fixedTitle ?? title.trim();

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Send governance request to ${contactName}`}
      footer={
        <div className="flex justify-end gap-2">
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            isDisabled={sending || !effectiveTitle}
            onClick={() =>
              onSubmit({
                title: effectiveTitle,
                description: description.trim(),
                dueDate: dueDate || null,
              })
            }
          >
            {sending ? "Sending…" : "Send request"}
          </ActionButton>
        </div>
      }
    >
      <div className="space-y-3 py-1">
        <FormControl>
          <FormControlLabel htmlFor="governance-title">Request title</FormControlLabel>
          {fixedTitle ? (
            <p className="m-0 rounded-md border border-border bg-surface-subtle px-3 py-2 text-sm text-foreground">
              {fixedTitle}
            </p>
          ) : (
            <TextInput
              id="governance-title"
              placeholder="e.g. Approve event budget direction"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          )}
        </FormControl>
        <FormControl>
          <FormControlLabel
            className="text-xs font-medium text-foreground-muted"
            htmlFor="governance-description"
          >
            Context
          </FormControlLabel>
          <TextAreaInput
            id="governance-description"
            className="min-h-24 resize-none border-border bg-surface text-foreground placeholder:text-foreground-muted"
            placeholder="Describe the decision or approval you need from this stakeholder…"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel
            className="text-xs font-medium text-foreground-muted"
            htmlFor="governance-due-date"
          >
            Due date
          </FormControlLabel>
          <DatePicker
            id="governance-due-date"
            placeholder="Select due date"
            value={dueDate}
            onChange={setDueDate}
          />
        </FormControl>
      </div>
    </AppDialog>
  );
}
