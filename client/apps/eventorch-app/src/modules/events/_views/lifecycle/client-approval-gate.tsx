"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useAuthStore } from "@/modules/auth";
import {
  useApprovals,
  useCreateApprovalMutation,
  useSendApprovalMutation,
  useWithdrawApprovalMutation,
} from "../../hooks/use-approvals";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import { ClientGovernanceDialog } from "../dashboards/client-governance-dialog";
import type { ApprovalStatus, ApprovalSubjectType } from "../../types/approval";

interface ClientApprovalGateProperties {
  readonly eventId: string;
  readonly subjectType: ApprovalSubjectType;
  readonly requestTitle: string;
}

const statusBadge: Record<
  ApprovalStatus,
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  DRAFT: { label: "Draft", variant: "outline" },
  SENT: { label: "Awaiting client decision", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "danger" },
  REJECTED: { label: "Rejected", variant: "danger" },
  WITHDRAWN: { label: "Withdrawn", variant: "outline" },
  EXPIRED: { label: "Expired", variant: "outline" },
};

/**
 * Reusable gate panel binding a lifecycle stage gate to a real client
 * decision on the generic Approval aggregate — request, track, and
 * withdraw, scoped to one subjectType per gate (e.g. EVENT_PLAN for
 * Concept Approval).
 */
export function ClientApprovalGate({
  eventId,
  subjectType,
  requestTitle,
}: ClientApprovalGateProperties) {
  const user = useAuthStore((state) => state.user);
  const approvalsQuery = useApprovals(eventId);
  const contactsQuery = useEventClientContacts(eventId);
  const createApproval = useCreateApprovalMutation(eventId);
  const sendApproval = useSendApprovalMutation(eventId);
  const withdrawApproval = useWithdrawApprovalMutation(eventId);

  const [governanceOpen, setGovernanceOpen] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    null,
  );

  const approvals = approvalsQuery.data ?? [];
  const relevant = approvals.filter((a) => a.subjectType === subjectType);
  const latest = relevant[0] ?? null;
  const contacts = contactsQuery.data ?? [];
  const selectedContact =
    contacts.find((c) => c.id === selectedContactId) ?? contacts[0] ?? null;

  const canRequest =
    !latest ||
    latest.status === "WITHDRAWN" ||
    latest.status === "REJECTED" ||
    latest.status === "CHANGES_REQUESTED";

  return (
    <Card className="border border-rule bg-eo-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Icon className="text-accent" name="Shield" size={15} />
          Client approval
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {latest ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusBadge[latest.status].variant}>
              {statusBadge[latest.status].label}
            </Badge>
            {latest.recipientName ? (
              <span className="text-xs text-ink-4">{latest.recipientName}</span>
            ) : null}
            {latest.decidedAt ? (
              <span className="text-xs text-ink-5">
                ·{" "}
                {new Intl.DateTimeFormat(undefined, {
                  dateStyle: "medium",
                }).format(new Date(latest.decidedAt))}
              </span>
            ) : null}
          </div>
        ) : (
          <p className="m-0 text-sm text-ink-4">No approval requested yet.</p>
        )}

        {latest?.decisionComment ? (
          <p className="m-0 rounded-md border border-rule bg-paper px-3 py-2 text-xs text-ink-4">
            {latest.decisionComment}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {canRequest ? (
            contacts.length > 0 ? (
              <>
                {contacts.length > 1 ? (
                  <Select
                    value={selectedContact?.id}
                    onValueChange={setSelectedContactId}
                  >
                    <SelectTrigger className="h-8 w-48 text-xs">
                      <SelectValue placeholder="Select a contact" />
                    </SelectTrigger>
                    <SelectContent>
                      {contacts.map((contact) => (
                        <SelectItem key={contact.id} value={contact.id}>
                          {contact.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                <Button
                  disabled={!selectedContact}
                  onClick={() => setGovernanceOpen(true)}
                  size="sm"
                >
                  Request client approval
                </Button>
              </>
            ) : (
              <p className="m-0 text-xs text-ink-5">
                Add a client contact before requesting approval.{" "}
                <Link
                  className="font-medium text-accent hover:underline"
                  href={`/events/${eventId}/people`}
                >
                  Add contact
                </Link>
              </p>
            )
          ) : null}

          {latest?.status === "SENT" ? (
            <Button
              disabled={withdrawApproval.isPending}
              onClick={() => withdrawApproval.mutate(latest.id)}
              size="sm"
              variant="outline"
            >
              {withdrawApproval.isPending ? "Withdrawing…" : "Withdraw"}
            </Button>
          ) : null}

          <Link
            className="text-xs font-medium text-accent hover:underline"
            href={`/events/${eventId}/control/approvals`}
          >
            View approval history
          </Link>
        </div>
      </CardContent>

      {selectedContact ? (
        <ClientGovernanceDialog
          open={governanceOpen}
          contactName={selectedContact.name}
          sending={createApproval.isPending || sendApproval.isPending}
          onOpenChange={setGovernanceOpen}
          onSubmit={(values) => {
            if (!user?.id) return;
            createApproval.mutate(
              {
                subjectType,
                subjectId: null,
                title: values.title || requestTitle,
                description: values.description || null,
                requestedBy: user.id,
                recipientContactId: selectedContact.id,
                dueDate: values.dueDate,
              },
              {
                onSuccess: (approval) => {
                  sendApproval.mutate(
                    {
                      approvalId: approval.id,
                      payload: {
                        snapshotJson: JSON.stringify({
                          stakeholder: selectedContact.name,
                          request: values.title || requestTitle,
                        }),
                      },
                    },
                    { onSuccess: () => setGovernanceOpen(false) },
                  );
                },
              },
            );
          }}
        />
      ) : null}
    </Card>
  );
}
