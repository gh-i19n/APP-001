"use client";

import type {
  OrganizationInvitationAction,
  OrganizationRole,
} from "@/features/invitations/services/organization-invitation.service";
import { useSendOrganizationInvitation } from "@/features/invitations/services/organization-invitation.service";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { cn } from "@eventorch/ui/lib/utils";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import {
  FormControl,
  FormControlDescription,
  FormControlGroup,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlGroup,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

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
        <ActionButton
          type="button"
          variant="outline"
          onClick={() => router.push(returnTo)}
        >
          {result.outcome === "DIRECTLY_ADDED"
            ? "Continue to event"
            : "Return to event"}
        </ActionButton>
      ) : null}
      <ActionButton type="button" onClick={() => handleOpenChange(false)}>
        Done
      </ActionButton>
    </div>
  ) : (
    <div className="flex justify-end gap-2">
      <ActionButton
        type="button"
        variant="outline"
        onClick={() => handleOpenChange(false)}
        isDisabled={action.isPending}
      >
        Cancel
      </ActionButton>
      <ActionButton
        type="submit"
        form="add-organization-member"
        isLoading={action.isPending}
        isDisabled={!email.trim() || action.isPending}
      >
        {action.isPending ? "Adding…" : "Add member"}
      </ActionButton>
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
            <span
              className={cn(
                "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full",
                result.deliveryStatus === "SENT"
                  ? "bg-success-subtle text-success"
                  : "bg-warning-subtle text-warning",
              )}
            >
              <Icon
                name={
                  result.deliveryStatus !== "SENT"
                    ? "Warning2"
                    : result.outcome === "DIRECTLY_ADDED"
                      ? "TickCircle"
                      : "Sms"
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
            <InlineNotice tone="info" role="status">
              <Icon name="Info" size={16} />
              <InlineNoticeTitle>Share the invitation link</InlineNoticeTitle>
              <InlineNoticeDescription className="flex flex-wrap items-center justify-between gap-3">
                <span className="break-all">{result.inviteUrl}</span>
                <ActionButton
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
                </ActionButton>
              </InlineNoticeDescription>
            </InlineNotice>
          ) : null}
          {result.outcome === "DIRECTLY_ADDED" &&
          result.deliveryStatus !== "SENT" ? (
            <InlineNotice tone="warning" role="status">
              <Icon name="Info" size={16} />
              <InlineNoticeTitle>Membership is active</InlineNoticeTitle>
              <InlineNoticeDescription>
                The person was added, but the notification email could not be
                sent.
              </InlineNoticeDescription>
            </InlineNotice>
          ) : null}
        </div>
      ) : (
        <form id="add-organization-member" onSubmit={submit} className="py-1">
          <FormControlGroup className="gap-5">
            <FormControl>
              <FormControlLabel htmlFor="organization-member-email">
                Work email
              </FormControlLabel>
              <TextInput
                id="organization-member-email"
                type="email"
                autoComplete="email"
                placeholder="name@organization.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <FormControlDescription>
                Existing accounts are added now. New people receive an
                organization invitation.
              </FormControlDescription>
            </FormControl>
            <FormControl>
              <FormControlLabel htmlFor="organization-member-role">
                Organization role
              </FormControlLabel>
              <SelectControl
                value={orgRole}
                onValueChange={(value) => setOrgRole(value as OrganizationRole)}
              >
                <SelectControlTrigger id="organization-member-role" className="w-full">
                  <SelectControlValue />
                </SelectControlTrigger>
                <SelectControlContent>
                  <SelectControlGroup>
                    <SelectControlItem value="ORG_MEMBER">Member</SelectControlItem>
                    <SelectControlItem value="ORG_ADMIN">Admin</SelectControlItem>
                  </SelectControlGroup>
                </SelectControlContent>
              </SelectControl>
              <FormControlDescription>
                Admins can manage organization access. Members can work in
                events they are assigned to.
              </FormControlDescription>
            </FormControl>
            {error ? (
              <InlineNotice tone="danger" role="alert">
                <Icon name="AlertCircle" size={16} />
                <InlineNoticeTitle>Could not add this person</InlineNoticeTitle>
                <InlineNoticeDescription>{error}</InlineNoticeDescription>
              </InlineNotice>
            ) : null}
          </FormControlGroup>
        </form>
      )}
    </AppDialog>
  );
}
