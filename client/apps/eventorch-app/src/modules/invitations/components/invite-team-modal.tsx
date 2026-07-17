"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Input } from "@eventorch/ui/components/input";
import type { EventRole } from "@/modules/events/types/corporate-planning";
import { useSendWorkspaceInviteMutation } from "../services/workspace-invitation.service";

const EVENT_ROLE_LABELS: Record<EventRole, string> = {
  LEAD_PLANNER: "Lead Planner",
  WORKSTREAM_LEAD: "Workstream Lead",
  SERVICE_OWNER: "Service Owner",
  COLLABORATOR: "Collaborator",
};

const EVENT_ROLES: EventRole[] = [
  "LEAD_PLANNER",
  "WORKSTREAM_LEAD",
  "SERVICE_OWNER",
  "COLLABORATOR",
];

interface InviteTeamModalProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

export function InviteTeamModal({
  eventId,
  open,
  onOpenChange,
}: InviteTeamModalProps) {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [eventRole, setEventRole] = useState<EventRole>("COLLABORATOR");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [directlyAdded, setDirectlyAdded] = useState(false);

  const invite = useSendWorkspaceInviteMutation(eventId);

  function reset() {
    setEmail("");
    setDisplayName("");
    setEventRole("COLLABORATOR");
    setError(null);
    setSent(false);
    setDirectlyAdded(false);
  }

  async function handleSend() {
    setError(null);
    try {
      const result = await invite.mutateAsync({
        email,
        displayName: displayName || null,
        eventRole,
      });
      setDirectlyAdded(result.outcome === "DIRECTLY_ADDED");
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send invitation",
      );
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Invite to workspace"
      footer={
        <div className="flex justify-end gap-2">
          {sent ? (
            <>
              <Button type="button" variant="outline" onClick={reset}>
                Send another
              </Button>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                Done
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={invite.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSend}
                disabled={!email.trim() || invite.isPending}
              >
                {invite.isPending ? "Sending…" : "Send invite"}
              </Button>
            </>
          )}
        </div>
      }
    >
      {sent ? (
        <div className="py-6 text-center space-y-2">
          <div className="text-3xl">{directlyAdded ? "✅" : "✉️"}</div>
          <p className="text-sm font-medium text-ink">
            {directlyAdded ? "Added to this event" : "Invitation sent"}
          </p>
          <p className="text-sm text-ink-4">
            {directlyAdded ? (
              <>
                <span className="text-ink">{email}</span> already has an account
                and was added to this event&rsquo;s team — no email needed.
              </>
            ) : (
              <>
                An invite link has been sent to{" "}
                <span className="text-ink">{email}</span>.
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 py-1">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Email *
            </label>
            <Input
              type="email"
              placeholder="colleague@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Name (optional)
            </label>
            <Input
              placeholder="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-widest">
              Access role
            </label>
            <Select
              value={eventRole}
              onValueChange={(v) => setEventRole(v as EventRole)}
            >
              <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EVENT_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {EVENT_ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
      )}
    </AppDialog>
  );
}
