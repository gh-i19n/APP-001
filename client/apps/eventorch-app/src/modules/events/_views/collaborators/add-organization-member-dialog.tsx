"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@eventorch/ui/components/field";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type {
  OrganizationInvitationAction,
  OrganizationRole,
} from "@/modules/invitations/services/organization-invitation.service";
import { useSendOrganizationInvitation } from "@/modules/invitations/services/organization-invitation.service";

interface AddOrganizationMemberDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly returnTo?: string;
}

export function AddOrganizationMemberDialog({
  open,
  onOpenChange,
  returnTo,
}: AddOrganizationMemberDialogProps) {
  const [email, setEmail] = useState("");
  const [orgRole, setOrgRole] = useState<OrganizationRole>("ORG_MEMBER");
  const [result, setResult] = useState<OrganizationInvitationAction | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const action = useSendOrganizationInvitation();
  const router = useRouter();

  function reset() {
    setEmail("");
    setOrgRole("ORG_MEMBER");
    setResult(null);
    setError(null);
    setCopied(false);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) reset();
    onOpenChange(nextOpen);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      setResult(await action.mutateAsync({ email: email.trim(), orgRole }));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not add or invite this person.",
      );
    }
  }

  async function copyInviteLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error("Could not copy the invitation link.");
    }
  }

  const footer = result ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {returnTo ? (
        <MainButton
          type="button"
          variant="outline"
          onClick={() => router.push(returnTo)}
        >
          {result.outcome === "DIRECTLY_ADDED" ? "Continue to event" : "Return to event"}
        </MainButton>
      ) : null}
      <MainButton type="button" onClick={() => handleOpenChange(false)}>
        Done
      </MainButton>
    </div>
  ) : (
    <div className="flex justify-end gap-2">
      <MainButton
        type="button"
        variant="outline"
        onClick={() => handleOpenChange(false)}
        isDisabled={action.isPending}
      >
        Cancel
      </MainButton>
      <MainButton
        type="submit"
        form="add-organization-member"
        isLoading={action.isPending}
        isDisabled={!email.trim() || action.isPending}
      >
        {action.isPending ? "Adding…" : "Add member"}
      </MainButton>
    </div>
  );

  return (
    <AppDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={
        result
          ? result.outcome === "DIRECTLY_ADDED"
            ? "Member added"
            : "Invitation created"
          : "Add organization member"
      }
      description="Add an existing Eventorch account now, or invite someone to join this organization. Event access is assigned separately from the People page."
      footer={footer}
      className="sm:max-w-lg"
    >
      {result ? (
        <div className="grid gap-4 py-2">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-success/10 text-success">
              <Icon
                name={
                  result.outcome === "DIRECTLY_ADDED" ? "TickCircle" : "Sms"
                }
                size={18}
              />
            </span>
            <div className="grid gap-1">
              <p className="text-sm font-medium text-foreground">
                {result.outcome === "DIRECTLY_ADDED"
                  ? `${email} is now an organization member.`
                  : `Invitation created for ${email}.`}
              </p>
              <p className="text-sm text-foreground-muted">
                {result.outcome === "DIRECTLY_ADDED"
                  ? "Choose an event People page to assign an event role and responsibilities."
                  : result.deliveryStatus === "SENT"
                    ? "The invitation email was submitted. The person becomes a member after accepting it."
                    : "The invitation is saved, but email could not be sent. Copy the link and share it directly."}
              </p>
            </div>
          </div>
          {result.inviteUrl && result.deliveryStatus !== "SENT" ? (
            <Alert>
              <Icon name="InfoCircle" size={16} />
              <AlertTitle>Share the invitation link</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span className="break-all">{result.inviteUrl}</span>
                <MainButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyInviteLink(result.inviteUrl!)}
                >
                  <Icon
                    name={copied ? "TickCircle" : "Copy"}
                    size={14}
                    className="mr-1.5"
                  />
                  {copied ? "Copied" : "Copy link"}
                </MainButton>
              </AlertDescription>
            </Alert>
          ) : null}
          {result.outcome === "DIRECTLY_ADDED" &&
          result.deliveryStatus !== "SENT" ? (
            <Alert>
              <Icon name="InfoCircle" size={16} />
              <AlertTitle>Membership is active</AlertTitle>
              <AlertDescription>
                The person was added, but the notification email could not be
                sent.
              </AlertDescription>
            </Alert>
          ) : null}
        </div>
      ) : (
        <form id="add-organization-member" onSubmit={submit} className="py-1">
          <FieldGroup className="gap-5">
            <Field className="gap-2">
              <FieldLabel htmlFor="organization-member-email">
                Work email
              </FieldLabel>
              <Input
                id="organization-member-email"
                type="email"
                autoComplete="email"
                placeholder="name@organization.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <FieldDescription style={{ marginTop: "-0.5rem" }}>
                Existing accounts are added now. New people receive an
                organization invitation.
              </FieldDescription>
            </Field>
            <Field className="gap-2">
              <FieldLabel htmlFor="organization-member-role">
                Organization role
              </FieldLabel>
              <Select
                value={orgRole}
                onValueChange={(value) => setOrgRole(value as OrganizationRole)}
              >
                <SelectTrigger id="organization-member-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="ORG_MEMBER">Member</SelectItem>
                    <SelectItem value="ORG_ADMIN">Admin</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription style={{ marginTop: "-0.5rem" }}>
                Admins can manage organization access. Members can work in
                events they are assigned to.
              </FieldDescription>
            </Field>
            {error ? (
              <Alert variant="destructive" role="alert">
                <Icon name="AlertCircle" size={16} />
                <AlertTitle>Could not add this person</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </FieldGroup>
        </form>
      )}
    </AppDialog>
  );
}
