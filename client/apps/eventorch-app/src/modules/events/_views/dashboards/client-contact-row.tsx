"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import { feedback } from "@/lib/tools/feedback";
import {
  useGrantClientPortalAccessMutation,
  useRevokeClientPortalAccessMutation,
  useUpdateClientContactMutation,
  useRemoveClientContactMutation,
  type ClientPortalAccess,
  type EventClientContact,
} from "../../services/event-client-contact.service";
import {
  useCreateApprovalMutation,
  useSendApprovalMutation,
} from "../../hooks/use-approvals";
import { ClientContactDialog } from "./client-contact-dialog";
import { ClientGovernanceDialog } from "./client-governance-dialog";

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
      <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-surface sm:flex-nowrap sm:px-4 sm:py-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-primary-subtle border border-border text-primary text-xs font-semibold shrink-0">
          {initials}
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-foreground truncate">
            {contact.name}
          </div>
          {contact.email ? (
            <div className="text-xs text-foreground-muted truncate">{contact.email}</div>
          ) : null}
        </div>
        {contact.role ? (
          <span className="text-xs text-foreground-muted bg-surface-subtle border border-border rounded px-1.5 py-0.5 shrink-0">
            {contact.role}
          </span>
        ) : null}
        {portalBadge ? (
          <Badge className="text-xs" variant={portalBadge.variant}>
            {portalBadge.label}
          </Badge>
        ) : null}
        {grantPortalAccess.isPending ? (
          <span className="text-xs text-foreground-muted">Sending invitation…</span>
        ) : null}
        {canManageTeam ? <DropdownMenu open={actionsOpen} onOpenChange={setActionsOpen}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Contact actions"
              className="grid h-9 w-9 place-items-center rounded text-foreground-muted transition-colors hover:bg-surface hover:text-foreground sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Icon name="MoreHorizontal" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                setActionsOpen(false);
                grantPortalAccess.mutate(contact.id, {
                  onSuccess: () =>
                    feedback.success(`Portal invitation sent to ${contact.name}`),
                  onError: (error) =>
                    feedback.error(
                      error,
                      "The portal invitation could not be sent.",
                    ),
                });
              }}
            >
              {inviteLabel}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={createApproval.isPending || sendApproval.isPending}
              onClick={() => setGovernanceOpen(true)}
            >
              Send governance request
            </DropdownMenuItem>
            {portalAccess ? (
              <DropdownMenuItem
                disabled={revokePortalAccess.isPending}
                onClick={() => {
                  setActionsOpen(false);
                  setRevokeOpen(true);
                }}
              >
                {revokePortalAccess.isPending
                  ? "Revoking…"
                  : "Revoke portal access"}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => { setActionsOpen(false); setEditing(true); }}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-danger focus:text-danger"
              disabled={remove.isPending}
              onClick={() => {
                setActionsOpen(false);
                setRemoveOpen(true);
              }}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu> : null}
      </div>

      {canManageTeam ? <ClientContactDialog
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
      /> : null}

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

      {canManageTeam ? <ClientGovernanceDialog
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
      /> : null}
    </>
  );
}
