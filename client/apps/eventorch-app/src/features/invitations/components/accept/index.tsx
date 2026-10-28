"use client";

import { establishSession } from "@/features/authentication/hooks/establish-connection";
import { INVITE_ROLE_LABELS } from "@/features/invitations/lib/invite-role-labels";
import {
  useAcceptWorkspaceInvitation,
  useWorkspaceInvitation,
} from "@/features/invitations/services/workspace-invitation.service";
import { useSession } from "@/infrastructure/session/index";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface AcceptViewProps {
  readonly token: string;
}

// Page shown when someone follows a workspace invite link. It looks up the
// invitation by token, lets the invitee set a password (or sign in with an
// existing one), and on submit accepts the invite and signs them straight
// into the event workspace.
export function AcceptInviteView({ token }: AcceptViewProps) {
  const router = useRouter();
  const { refresh } = useSession();

  const { data: invite, isLoading, isError } = useWorkspaceInvitation(token);
  const accept = useAcceptWorkspaceInvitation(token);

  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  if (isError || !invite) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-surface px-4 py-8 sm:p-6">
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="text-3xl">🔗</div>
          <h1 className="font-sans text-2xl font-medium text-foreground">
            Invitation not found
          </h1>
          <p className="text-foreground-muted text-sm leading-relaxed">
            This link may have expired or already been used.
          </p>
          <ActionButton
            type="button"
            variant="outline"
            onClick={() => router.push("/login")}
          >
            Go to login
          </ActionButton>
        </div>
      </main>
    );
  }

  const roleName = INVITE_ROLE_LABELS[invite.eventRole] ?? invite.eventRole;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const response = await accept.mutateAsync({
        password,
        firstName: firstName || undefined,
        lastName: lastName || undefined,
      });
      await establishSession(response);
      await refresh();
      router.push("/events");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-4 py-8 sm:p-6">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary-subtle border border-border mb-2">
            <Icon name="Users" size={20} className="text-primary" />
          </div>
          <h1 className="font-sans text-3xl font-medium tracking-tight text-foreground">
            You&apos;re invited
          </h1>
          <p className="text-foreground-muted text-sm leading-relaxed">
            <span className="font-medium text-foreground">
              {invite.invitedByName}
            </span>{" "}
            invited you to collaborate on{" "}
            <span className="font-medium text-foreground">
              {invite.eventName}
            </span>{" "}
            as <span className="font-medium text-foreground">{roleName}</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormControl>
              <FormControlLabel htmlFor="invite-first-name">First name</FormControlLabel>
              <TextInput
                id="invite-first-name"
                placeholder="First"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
              />
            </FormControl>
            <FormControl>
              <FormControlLabel htmlFor="invite-last-name">Last name</FormControlLabel>
              <TextInput
                id="invite-last-name"
                placeholder="Last"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
              />
            </FormControl>
          </div>

          <FormControl>
            <FormControlLabel htmlFor="invite-email">Email</FormControlLabel>
            <TextInput
              id="invite-email"
              value={invite.email}
              disabled
              className="bg-surface border-border text-foreground-muted"
            />
          </FormControl>

          <FormControl>
            <FormControlLabel htmlFor="invite-password">Password</FormControlLabel>
            <TextInput
              id="invite-password"
              type="password"
              placeholder="Set a password or enter existing"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="bg-surface border-border text-foreground placeholder:text-foreground-muted"
            />
            <p className="text-xs text-foreground-muted">
              If you already have an account, enter your existing password.
            </p>
          </FormControl>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <ActionButton
            type="submit"
            className="w-full"
            isDisabled={!password || accept.isPending}
            isLoading={accept.isPending}
          >
            {accept.isPending ? "Accepting…" : "Accept invitation"}
          </ActionButton>
        </form>
      </div>
    </main>
  );
}
