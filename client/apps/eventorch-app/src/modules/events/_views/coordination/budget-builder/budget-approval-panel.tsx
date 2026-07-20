"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import type { BudgetResponse, BudgetVersionView } from "../../../types/budget";
import type { ApprovalResponse } from "../../../types/approval";
import { useEventClientContacts } from "../../../services/event-client-contact.service";
import {
  useBudgetVersions,
  useReopenBudget,
  useSendBudgetForApproval,
} from "../../../hooks/use-budget";
import { useWithdrawApprovalMutation } from "../../../hooks/use-approvals";

interface BudgetApprovalPanelProps {
  readonly eventId: string;
  readonly budget: BudgetResponse;
  readonly pendingApproval: ApprovalResponse | null;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function VersionRow({
  version,
  currency,
}: {
  readonly version: BudgetVersionView;
  readonly currency: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="rounded bg-paper-2 border border-rule px-1.5 py-0.5 text-xs font-medium text-ink-3">
          v{version.versionNumber}
        </span>
        <span className="text-xs text-ink-4">
          Approved {formatDate(version.approvedAt)}
        </span>
      </div>
      <span className="text-xs font-medium tabular-nums text-ink-3">
        {version.snapshot
          ? formatCurrency(
              version.snapshot.grandTotal,
              version.snapshot.currency ?? currency,
            )
          : "—"}
      </span>
    </div>
  );
}

/**
 * BUDGET approval workflow surface: send the live budget to a client contact
 * for approval, watch the pending state, and browse approved version history.
 * While an approval is pending or the budget is locked, the page's edit
 * affordances are disabled (enforced server-side too).
 */
export function BudgetApprovalPanel({
  eventId,
  budget,
  pendingApproval,
}: BudgetApprovalPanelProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [contactId, setContactId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const contacts = useEventClientContacts(eventId);
  const { data: versions = [] } = useBudgetVersions(eventId);
  const send = useSendBudgetForApproval(eventId);
  const reopen = useReopenBudget(eventId);
  const withdraw = useWithdrawApprovalMutation(eventId);

  const locked = budget.status === "LOCKED";

  async function handleSend() {
    setError(null);
    try {
      await send.mutateAsync({ recipientContactId: contactId });
      setDialogOpen(false);
      setContactId("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send for approval.",
      );
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-rule bg-eo-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Icon className="text-ink-4" name="FileCheck" size={15} />
          <h3 className="text-sm font-semibold text-ink">Budget approval</h3>
        </div>
        {locked ? (
          <Badge className="text-xs" variant="success">
            Approved{versions[0] ? ` v${versions[0].versionNumber}` : ""} ·
            Locked
          </Badge>
        ) : pendingApproval ? (
          <Badge className="text-xs" variant="warning">
            Pending client approval
          </Badge>
        ) : (
          <Badge className="text-xs" variant="outline">
            {versions.length > 0 ? "Reopened — not yet re-approved" : "Draft"}
          </Badge>
        )}
        <div className="ml-auto flex items-center gap-2">
          {locked ? (
            <Button
              disabled={reopen.isPending}
              size="sm"
              type="button"
              variant="outline"
              onClick={() => reopen.mutate(undefined)}
            >
              {reopen.isPending ? "Reopening…" : "Reopen for amendment"}
            </Button>
          ) : pendingApproval ? (
            <Button
              disabled={withdraw.isPending}
              size="sm"
              type="button"
              variant="outline"
              onClick={() => withdraw.mutate(pendingApproval.id)}
            >
              {withdraw.isPending ? "Withdrawing…" : "Withdraw request"}
            </Button>
          ) : (
            <Button
              size="sm"
              type="button"
              variant="primary"
              onClick={() => setDialogOpen(true)}
            >
              <Icon className="mr-1.5" name="Send" size={13} />
              Send for approval
            </Button>
          )}
        </div>
      </div>

      {pendingApproval ? (
        <p className="mt-2 text-xs text-ink-4">
          Sent to {pendingApproval.recipientName ?? "the client"}
          {pendingApproval.sentAt
            ? ` on ${formatDate(pendingApproval.sentAt)}`
            : ""}
          . Budget edits are blocked until they decide or the request is
          withdrawn.
        </p>
      ) : null}
      {locked ? (
        <p className="mt-2 text-xs text-ink-4">
          The approved budget is locked. Financial records (commitments,
          invoices, payments, budget changes) keep flowing; reopen to amend the
          structure and request re-approval.
        </p>
      ) : null}

      {versions.length > 0 ? (
        <div className="mt-3">
          <div className="text-xs font-semibold uppercase tracking-widest text-ink-5">
            Version history
          </div>
          <div className="mt-1.5 rounded-lg border border-rule bg-paper divide-y divide-rule">
            {versions.map((version) => (
              <VersionRow
                key={version.id}
                currency={budget.currency}
                version={version}
              />
            ))}
          </div>
        </div>
      ) : null}

      <AppDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDialogOpen(false);
            setError(null);
          }
        }}
        title="Send budget for approval"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={send.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleSend()}
              disabled={!contactId || send.isPending}
            >
              {send.isPending ? "Sending…" : "Send"}
            </Button>
          </div>
        }
      >
        <div className="grid gap-3.5 py-1">
          <p className="text-sm text-ink-4">
            The client reviews a frozen snapshot of the current budget —{" "}
            <span className="text-ink">
              {formatCurrency(budget.grandTotal, budget.currency)}
            </span>{" "}
            grand total across {budget.lines.length} line(s). Edits are blocked
            while the request is out.
          </p>
          <div className="grid gap-1.5">
            <Label>Client contact</Label>
            <Select value={contactId} onValueChange={setContactId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a contact" />
              </SelectTrigger>
              <SelectContent>
                {(contacts.data ?? []).map((contact) => (
                  <SelectItem key={contact.id} value={contact.id}>
                    {contact.name} · {contact.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {contacts.data && contacts.data.length === 0 ? (
              <p className="text-xs text-ink-5">
                No client contacts yet — add one on the event&rsquo;s Clients
                page first.
              </p>
            ) : null}
          </div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
        </div>
      </AppDialog>
    </div>
  );
}
