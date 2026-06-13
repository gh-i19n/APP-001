"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@eventorch/ui/components/dialog";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import type { CreateProposalPayload } from "../../../types/proposal";

interface CreateProposalDialogProperties {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (payload: CreateProposalPayload) => void;
  readonly isPending: boolean;
}

export function CreateProposalDialog({
  open,
  onClose,
  onSubmit,
  isPending,
}: CreateProposalDialogProperties) {
  const [title, setTitle] = useState("");
  const [providerId, setProviderId] = useState("");
  const [amount, setAmount] = useState("");
  const [scope, setScope] = useState("");

  function handleSubmit() {
    const trimmedTitle = title.trim();
    const trimmedProvider = providerId.trim();
    if (!trimmedTitle || !trimmedProvider) return;
    const parsed = parseFloat(amount.replace(/,/g, ""));
    onSubmit({
      title: trimmedTitle,
      providerId: trimmedProvider,
      proposedAmount: Number.isFinite(parsed) ? parsed : null,
      proposedScope: scope.trim() || null,
    });
    setTitle("");
    setProviderId("");
    setAmount("");
    setScope("");
  }

  const isValid = title.trim().length > 0 && providerId.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Proposal</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-ink-4"
              htmlFor="proposal-title"
            >
              Title <span className="text-danger">*</span>
            </label>
            <Input
              id="proposal-title"
              placeholder="e.g. Catering proposal from ABC"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-ink-4"
              htmlFor="provider-id"
            >
              Provider ID <span className="text-danger">*</span>
            </label>
            <Input
              id="provider-id"
              placeholder="Provider UUID"
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-ink-4"
              htmlFor="proposal-amount"
            >
              Proposed Amount
            </label>
            <Input
              id="proposal-amount"
              placeholder="e.g. 12500"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-ink-4"
              htmlFor="proposal-scope"
            >
              Scope
            </label>
            <textarea
              id="proposal-scope"
              className="w-full rounded-lg border border-rule bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-5 focus:border-accent focus:outline-none"
              placeholder="Brief description of what is included…"
              rows={3}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!isValid || isPending}
            variant="primary"
            onClick={handleSubmit}
          >
            Add Proposal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
