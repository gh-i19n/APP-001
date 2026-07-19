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
import {
  useGrantClientPortalAccessMutation,
  useRevokeClientPortalAccessMutation,
  useUpdateClientContactMutation,
  useRemoveClientContactMutation,
  type ClientPortalAccess,
  type EventClientContact,
} from "../../services/event-client-contact.service";
import { useSession } from "@/lib/session";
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
}: {
  readonly contact: EventClientContact;
  readonly eventId: string;
  readonly portalAccess: ClientPortalAccess | null;
}) {
  const [editing, setEditing] = useState(false);
  const [governanceOpen, setGovernanceOpen] = useState(false);
  // useAuthStore only holds the just-logged-in-this-tab identity (never
  // rehydrated on page load/refresh) — useSession() is the source that's
  // reliably populated for an already-authenticated visit, which is the
  // normal case here.
  const { data: session } = useSession();
  const user = session?.user;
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
      <div className="group flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-paper sm:flex-nowrap sm:px-4 sm:py-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
          {initials}
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-ink truncate">
            {contact.name}
          </div>
          {contact.email ? (
            <div className="text-xs text-ink-4 truncate">{contact.email}</div>
          ) : null}
        </div>
        {contact.role ? (
          <span className="text-xs text-ink-4 bg-paper-2 border border-rule rounded px-1.5 py-0.5 shrink-0">
            {contact.role}
          </span>
        ) : null}
        {portalBadge ? (
          <Badge className="text-xs" variant={portalBadge.variant}>
            {portalBadge.label}
          </Badge>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Contact actions"
              className="grid h-9 w-9 place-items-center rounded text-ink-4 transition-colors hover:bg-eo-card hover:text-ink sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Icon name="MoreHorizontal" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              disabled={grantPortalAccess.isPending}
              onClick={() => grantPortalAccess.mutate(contact.id)}
            >
              {grantPortalAccess.isPending ? "Sending…" : inviteLabel}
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
                onClick={() => revokePortalAccess.mutate(portalAccess.id)}
              >
                {revokePortalAccess.isPending
                  ? "Revoking…"
                  : "Revoke portal access"}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setEditing(true)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(contact.id)}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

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
            { onSuccess: () => setEditing(false) },
          );
        }}
      />

      <ClientGovernanceDialog
        open={governanceOpen}
        contactName={contact.name}
        sending={createApproval.isPending || sendApproval.isPending}
        onOpenChange={setGovernanceOpen}
        onSubmit={(values) => {
          if (!user?.id) {
            return;
          }
          createApproval.mutate(
            {
              subjectType: "CUSTOM",
              subjectId: null,
              title: values.title,
              description: values.description || null,
              requestedBy: user.id,
              recipientContactId: contact.id,
              dueDate: values.dueDate,
            },
            {
              onSuccess: (approval) => {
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
                    onSuccess: () => setGovernanceOpen(false),
                  },
                );
              },
            },
          );
        }}
      />
    </>
  );
}
