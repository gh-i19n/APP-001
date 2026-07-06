"use client";

import { useEffect, useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";

interface ClientGovernanceDialogProperties {
  readonly open: boolean;
  readonly contactName: string;
  readonly sending: boolean;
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

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Send governance request to ${contactName}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={sending || !title.trim()}
            onClick={() =>
              onSubmit({
                title: title.trim(),
                description: description.trim(),
                dueDate: dueDate || null,
              })
            }
          >
            {sending ? "Sending…" : "Send request"}
          </Button>
        </div>
      }
    >
      <div className="space-y-3 py-1">
        <div className="space-y-1.5">
          <label
            className="text-xs font-medium text-ink-4"
            htmlFor="governance-title"
          >
            Request title
          </label>
          <Input
            id="governance-title"
            placeholder="e.g. Approve event budget direction"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label
            className="text-xs font-medium text-ink-4"
            htmlFor="governance-description"
          >
            Context
          </label>
          <Textarea
            id="governance-description"
            className="min-h-24 resize-none border-rule bg-eo-card text-ink placeholder:text-ink-5"
            placeholder="Describe the decision or approval you need from this stakeholder…"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label
            className="text-xs font-medium text-ink-4"
            htmlFor="governance-due-date"
          >
            Due date
          </label>
          <Input
            id="governance-due-date"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </div>
      </div>
    </AppDialog>
  );
}
