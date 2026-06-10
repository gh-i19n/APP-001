"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/components/dialog";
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

  const invite = useSendWorkspaceInviteMutation(eventId);

  function reset() {
    setEmail("");
    setDisplayName("");
    setEventRole("COLLABORATOR");
    setError(null);
    setSent(false);
  }

  async function handleSend() {
    setError(null);
    try {
      await invite.mutateAsync({
        email,
        displayName: displayName || null,
        eventRole,
      });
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
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md bg-paper border-rule">
        <DialogHeader>
          <DialogTitle className="text-ink font-serif text-2xl font-medium leading-tight">
            Invite to workspace
          </DialogTitle>
          <DialogDescription className="sr-only">
            Send a workspace invitation by email
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="py-6 text-center space-y-2">
            <div className="text-3xl">✉️</div>
            <p className="text-sm font-medium text-ink">Invitation sent</p>
            <p className="text-sm text-ink-4">
              An invite link has been sent to{" "}
              <span className="text-ink">{email}</span>.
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

        <DialogFooter className="gap-2">
          {sent ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  reset();
                }}
              >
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
