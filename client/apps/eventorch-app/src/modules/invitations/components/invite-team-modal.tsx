"use client";

import { useState } from "react";
import { MainButton } from "@eventorch/ui/lib/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { EventRole } from "@/modules/events/types/corporate-planning";
import { useSendWorkspaceInviteMutation } from "../services/workspace-invitation.service";
import type { SendInviteOutcome } from "../services/workspace-invitation.service";
import { INVITE_ROLE_OPTIONS } from "../lib/invite-role-labels";

interface InviteTeamModalProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onInviteSent?: (outcome: SendInviteOutcome) => void;
}

// Modal that lets a planner send (or directly complete) a workspace invite
// for a teammate. Shows a form while collecting details, then swaps to a
// confirmation state once the invite request succeeds.
export function InviteTeamModal({
  eventId,
  open,
  onOpenChange,
  onInviteSent,
}: InviteTeamModalProps) {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [eventRole, setEventRole] = useState<EventRole>("COLLABORATOR");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [directlyAdded, setDirectlyAdded] = useState(false);

  const invite = useSendWorkspaceInviteMutation(eventId);

  // Resets all form fields and status flags back to their initial state —
  // used both when the modal closes and when the planner wants to send
  // another invite from the confirmation screen.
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
      onInviteSent?.(result.outcome);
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
              <MainButton type="button" variant="outline" onClick={reset}>
                Send another
              </MainButton>
              <MainButton type="button" onClick={() => handleOpenChange(false)}>
                Done
              </MainButton>
            </>
          ) : (
            <>
              <MainButton
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                isDisabled={invite.isPending}
              >
                Cancel
              </MainButton>
              <MainButton
                type="button"
                onClick={handleSend}
                isDisabled={!email.trim() || invite.isPending}
                isLoading={invite.isPending}
              >
                {invite.isPending ? "Sending…" : "Send invite"}
              </MainButton>
            </>
          )}
        </div>
      }
    >
      {sent ? (
        <div className="py-6 text-center space-y-2">
          <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
            <Icon name={directlyAdded ? "TickCircle" : "Sms"} size={20} />
          </div>
          <p className="text-sm font-medium text-foreground">
            {directlyAdded ? "Added to this event" : "Invitation sent"}
          </p>
          <p className="text-sm text-foreground-muted">
            {directlyAdded ? (
              <>
                <span className="text-foreground">{email}</span> already has an account
                and was added to this event&rsquo;s team. An in-app notification and
                email were sent.
              </>
            ) : (
              <>
                An invite link has been sent to{" "}
                <span className="text-foreground">{email}</span>.
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 py-1">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-foreground-muted">
              Email *
            </label>
            <Input
              type="email"
              placeholder="colleague@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-foreground-muted">
              Name (optional)
            </label>
            <Input
              placeholder="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-foreground-muted">
              Access role
            </label>
            <Select
              value={eventRole}
              onValueChange={(v) => setEventRole(v as EventRole)}
            >
              <SelectTrigger className="w-full bg-surface border-border text-foreground">
                <SelectValue>
                  {
                    INVITE_ROLE_OPTIONS.find((o) => o.value === eventRole)
                      ?.label
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {INVITE_ROLE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex flex-col items-start gap-0.5">
                      <span className="text-sm text-foreground">{option.label}</span>
                      <span className="text-xs text-foreground-muted">
                        {option.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
        </div>
      )}
    </AppDialog>
  );
}
