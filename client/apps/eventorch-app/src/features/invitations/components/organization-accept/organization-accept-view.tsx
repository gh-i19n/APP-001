"use client";

import { establishSession } from "@/features/authentication/hooks/establish-connection";
import {
  useAcceptOrganizationInvitation,
  useOrganizationInvitation,
} from "@/features/invitations/services/organization-invitation.service";
import { useSession } from "@/infrastructure/session/index";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/primitives/alert";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AcceptOrganizationInvitationView({
  token,
}: {
  readonly token: string;
}) {
  const router = useRouter();
  const { refresh } = useSession();
  const invitationQuery = useOrganizationInvitation(token);
  const accept = useAcceptOrganizationInvitation(token);
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (invitationQuery.isLoading) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background">
        <p className="text-sm text-foreground-muted">Loading invitation…</p>
      </main>
    );
  }

  if (invitationQuery.isError || !invitationQuery.data) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 py-8">
        <div className="grid w-full max-w-md gap-4 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full border border-border bg-surface-subtle text-foreground-muted">
            <Icon name="ExternalLink" size={18} />
          </span>
          <h1 className="text-xl font-semibold text-foreground">
            Invitation unavailable
          </h1>
          <p className="text-sm text-foreground-muted">
            This invitation may have expired or been revoked. Ask an
            organization admin to send a new one.
          </p>
          <ActionButton
            type="button"
            variant="outline"
            onClick={() => router.push("/login")}
          >
            Go to sign in
          </ActionButton>
        </div>
      </main>
    );
  }

  const invitation = invitationQuery.data;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const response = await accept.mutateAsync({
        password,
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
      });
      await establishSession(response);
      await refresh();
      router.replace("/events");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not accept this invitation.",
      );
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-8">
      <section className="w-full max-w-md rounded-lg border border-border bg-surface p-6 sm:p-8">
        <header className="mb-6 grid gap-3 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full border border-border bg-surface-subtle text-foreground-muted">
            <Icon name="People" size={19} />
          </span>
          <h1 className="text-xl font-semibold text-foreground">
            Join {invitation.organizationName}
          </h1>
          <p className="text-sm text-foreground-muted">
            {invitation.invitedByName} invited you to join as an{" "}
            {invitation.orgRole === "ORG_ADMIN"
              ? "organization admin"
              : "organization member"}
            . You can be assigned to events separately after joining.
          </p>
        </header>

        <form onSubmit={submit}>
          <FieldGroup className="gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="org-invite-first-name">
                  First name
                </FieldLabel>
                <Input
                  id="org-invite-first-name"
                  autoComplete="given-name"
                  placeholder="First name"
                  required
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="org-invite-last-name">
                  Last name
                </FieldLabel>
                <Input
                  id="org-invite-last-name"
                  autoComplete="family-name"
                  placeholder="Last name"
                  required
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="org-invite-email">Email</FieldLabel>
              <Input id="org-invite-email" value={invitation.email} disabled />
            </Field>
            <Field>
              <FieldLabel htmlFor="org-invite-password">Password</FieldLabel>
              <Input
                id="org-invite-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <FieldDescription>
                Create a password with at least 8 characters, or enter your
                existing Eventorch account password.
              </FieldDescription>
            </Field>
            {error ? (
              <Alert variant="destructive" role="alert">
                <Icon name="AlertCircle" size={16} />
                <AlertTitle>Could not accept invitation</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <ActionButton
              type="submit"
              className="w-full"
              isDisabled={
                !firstName.trim() ||
                !lastName.trim() ||
                password.length < 8 ||
                accept.isPending
              }
              isLoading={accept.isPending}
            >
              {accept.isPending ? "Joining…" : "Accept invitation"}
            </ActionButton>
          </FieldGroup>
        </form>
      </section>
    </main>
  );
}
