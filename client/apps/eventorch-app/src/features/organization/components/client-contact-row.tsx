"use client";

import {
  useCreateApprovalMutation,
  useSendApprovalMutation,
  } from "@/features/approvals/hooks/use-approvals";
import {
  useGrantClientPortalAccessMutation,
  useRemoveClientContactMutation,
  useRevokeClientPortalAccessMutation,
  useUpdateClientContactMutation,
  type ClientPortalAccess,
  type EventClientContact,
  } from "@/features/event-workspace/services/event-client-contact.service";
import { ClientContactDialog } from "@/features/organization/components/client-contact-dialog";
import { ClientGovernanceDialog } from "@/features/organization/components/client-governance-dialog";
import { feedback } from "@/infrastructure/services/feedback";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import { MemberAvatar } from "@eventorch/ui/components/member-avatar";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuSeparator,
  ActionMenuTrigger,
  } from "@eventorch/ui/components/menu-composition";
import { RecordTableCell,
} from "@eventorch/ui/components/record-table";
import { useState } from "react";

export function ClientContactRow({
  contact,
  eventId,
  portalAccess,
  canManageTeam,
}: {
  readonly contact: EventClientContact;
  readonly eventId: string;
  readonly portalAccess: ClientPortalAccess | null;
  readonly canManageTeam: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [governanceOpen, setGovernanceOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  // Both destructive actions confirm before running — removing a contact and
  // revoking portal access are not recoverable from this screen.
  const [removeOpen, setRemoveOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const update = useUpdateClientContactMutation(eventId);
  const remove = useRemoveClientContactMutation(eventId);
  const grantPortalAccess = useGrantClientPortalAccessMutation(eventId);
  const revokePortalAccess = useRevokeClientPortalAccessMutation(eventId);
  const createApproval = useCreateApprovalMutation(eventId);
  const sendApproval = useSendApprovalMutation(eventId);

  const initials = contact.name
    .split(" ")
    .map((n) => n[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const inviteLabel =
    portalAccess == null || portalAccess.accessStatus === "REVOKED"
      ? "Invite to client portal"
      : "Resend client portal access";

  const portalBadge =
    portalAccess == null
      ? null
      : portalAccess.accessStatus === "ACTIVE"
        ? { label: "Portal active", variant: "success" as const }
        : portalAccess.accessStatus === "INVITED"
          ? { label: "Portal invited", variant: "warning" as const }
          : { label: "Portal revoked", variant: "outline" as const };

  return (
    <>
      <tr className="group">
        <RecordTableCell>
          <div className="flex min-w-0 items-center gap-3">
            <MemberAvatar
              className="border border-border"
              fallbackClassName="bg-primary-subtle text-xs font-semibold text-primary"
              initials={initials}
              name={contact.name}
              src="https://github.com/shadcn.png"
            />
            <div className="min-w-0">
              <div className="truncate font-medium">{contact.name}</div>
              <div className="truncate text-xs text-foreground-muted">
                {contact.email}
              </div>
            </div>
          </div>
        </RecordTableCell>
        <RecordTableCell className="text-foreground-muted">
          {contact.role || "Not specified"}
        </RecordTableCell>
        <RecordTableCell>
          {grantPortalAccess.isPending ? (
            <StatusPill variant="secondary">Sending invitation…</StatusPill>
          ) : portalBadge ? (
            <StatusPill variant={portalBadge.variant}>{portalBadge.label}</StatusPill>
          ) : (
            <StatusPill variant="outline">Not invited</StatusPill>
          )}
        </RecordTableCell>
        <RecordTableCell className="w-12 text-right">
          {canManageTeam ? (
            <ActionMenuRoot open={actionsOpen} onOpenChange={setActionsOpen}>
              <ActionMenuTrigger asChild>
                <ActionButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  ariaLabel={`Actions for ${contact.name}`}
                  isIconOnly
                  icon={<Icon name="MoreHorizontal" size={15} />}
                  className="size-9 text-foreground-muted sm:size-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                />
              </ActionMenuTrigger>
              <ActionMenuContent align="end">
                <ActionMenuItem
                  onClick={() => {
                    setActionsOpen(false);
                    grantPortalAccess.mutate(contact.id, {
                      onSuccess: () =>
                        feedback.success(
                          `Portal invitation sent to ${contact.name}`,
                        ),
                      onError: (error) =>
                        feedback.error(
                          error,
                          "The portal invitation could not be sent.",
                        ),
                    });
                  }}
                >
                  {inviteLabel}
                </ActionMenuItem>
                <ActionMenuItem
                  disabled={createApproval.isPending || sendApproval.isPending}
                  onClick={() => setGovernanceOpen(true)}
                >
                  Send governance request
                </ActionMenuItem>
                {portalAccess ? (
                  <ActionMenuItem
                    disabled={revokePortalAccess.isPending}
                    onClick={() => {
                      setActionsOpen(false);
                      setRevokeOpen(true);
                    }}
                  >
                    {revokePortalAccess.isPending
                      ? "Revoking…"
                      : "Revoke portal access"}
                  </ActionMenuItem>
                ) : null}
                <ActionMenuSeparator />
                <ActionMenuItem
                  onClick={() => {
                    setActionsOpen(false);
                    setEditing(true);
                  }}
                >
                  Edit
                </ActionMenuItem>
                <ActionMenuSeparator />
                <ActionMenuItem
                  className="text-danger focus:text-danger"
                  disabled={remove.isPending}
                  onClick={() => {
                    setActionsOpen(false);
                    setRemoveOpen(true);
                  }}
                >
                  {remove.isPending ? "Removing…" : "Remove"}
                </ActionMenuItem>
              </ActionMenuContent>
            </ActionMenuRoot>
          ) : null}
        </RecordTableCell>
      </tr>

      {canManageTeam ? (
        <ClientContactDialog
          open={editing}
          onOpenChange={(open) => {
            if (!open) setEditing(false);
          }}
          initial={{
            name: contact.name,
            email: contact.email,
            role: contact.role ?? "Read-only observer",
          }}
          saving={update.isPending}
          onSave={(values) => {
            update.mutate(
              {
                contactId: contact.id,
                name: values.name,
                email: values.email,
                role: values.role,
              },
              {
                onSuccess: () => {
                  setEditing(false);
                  feedback.success(`${values.name} updated`);
                },
                onError: (error) =>
                  feedback.error(error, "The contact could not be updated."),
              },
            );
          }}
        />
      ) : null}

      {/*
        Confirmations for the two irreversible actions. Each closes itself and
        reports the outcome through the toast channel, so the row does not need
        to hold an inline error state.
      */}
      <ConfirmDialog
        confirmLabel="Remove contact"
        description={`${contact.name} will no longer receive approval requests or portal access for this event. This cannot be undone.`}
        destructive
        isPending={remove.isPending}
        pendingLabel="Removing…"
        onConfirm={() =>
          remove.mutate(contact.id, {
            onSuccess: () => {
              setRemoveOpen(false);
              feedback.success(`${contact.name} removed`);
            },
            onError: (error) => {
              setRemoveOpen(false);
              feedback.error(error, "The contact could not be removed.");
            },
          })
        }
        onOpenChange={setRemoveOpen}
        open={removeOpen}
        title="Remove client contact?"
      />

      <ConfirmDialog
        confirmLabel="Revoke access"
        description={`${contact.name} will immediately lose access to the client portal for this event. You can invite them again later.`}
        destructive
        isPending={revokePortalAccess.isPending}
        pendingLabel="Revoking…"
        onConfirm={() => {
          if (!portalAccess) return;
          revokePortalAccess.mutate(portalAccess.id, {
            onSuccess: () => {
              setRevokeOpen(false);
              feedback.success(`Portal access revoked for ${contact.name}`);
            },
            onError: (error) => {
              setRevokeOpen(false);
              feedback.error(error, "Portal access could not be revoked.");
            },
          });
        }}
        onOpenChange={setRevokeOpen}
        open={revokeOpen}
        title="Revoke portal access?"
      />

      {canManageTeam ? (
        <ClientGovernanceDialog
          open={governanceOpen}
          contactName={contact.name}
          sending={createApproval.isPending || sendApproval.isPending}
          onOpenChange={setGovernanceOpen}
          onSubmit={(values) => {
            createApproval.mutate(
              {
                subjectType: "CUSTOM",
                subjectId: null,
                title: values.title,
                description: values.description || null,
                recipientContactId: contact.id,
                dueDate: values.dueDate,
              },
              {
                onSuccess: (approval) => {
                  /*
                   * Two-step chain: the approval record is created, then sent.
                   * Each step reports its own failure — a send that fails after
                   * a successful create leaves a real approval saved but not
                   * delivered, which the planner has to know about.
                   */
                  sendApproval.mutate(
                    {
                      approvalId: approval.id,
                      payload: {
                        snapshotJson: JSON.stringify({
                          stakeholder: contact.name,
                          role: contact.role,
                          request: values.title,
                        }),
                      },
                    },
                    {
                      onSuccess: () => {
                        setGovernanceOpen(false);
                        feedback.success(
                          `Governance request sent to ${contact.name}`,
                        );
                      },
                      onError: (error) =>
                        feedback.error(
                          error,
                          "The request was saved but could not be sent. Try sending it again.",
                        ),
                    },
                  );
                },
                onError: (error) =>
                  feedback.error(
                    error,
                    "The governance request could not be created.",
                  ),
              },
            );
          }}
        />
      ) : null}
    </>
  );
}
