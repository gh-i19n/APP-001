"use client";

import {
  RiskEditFields,
  type RiskEditFieldsProperties,
} from "@/features/risk-management/components/risk-edit-fields";
import { RiskReviewContent } from "@/features/risk-management/components/risk-review-content";
import {
  riskDecisionChoices,
  riskDecisionLabel,
} from "@/features/risk-management/utilities/risk-presentation";
import type {
  EventRisk,
  EventRiskDraft,
  EventRiskStatus,
} from "@eventorch/api/contracts/event-risk";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { cn } from "@eventorch/ui/lib/utils";
import { FormControlSet } from "@eventorch/ui/components/form-controls";
import { useEffect, useRef, useState } from "react";

const emptyDraft: EventRiskDraft = {
  risk: "",
  headline: null,
  likelihood: "MEDIUM",
  impact: "MEDIUM",
  mitigation: null,
  ownerUserId: null,
  affectedPackageId: null,
  triggerCondition: null,
  reviewDueDate: null,
};

function draftFromRisk(risk: EventRisk | "new"): EventRiskDraft {
  if (risk === "new") return emptyDraft;
  const {
    headline,
    likelihood,
    impact,
    mitigation,
    ownerUserId,
    affectedPackageId,
    triggerCondition,
    reviewDueDate,
  } = risk;
  return {
    risk: risk.risk,
    headline,
    likelihood,
    impact,
    mitigation,
    ownerUserId,
    affectedPackageId,
    triggerCondition,
    reviewDueDate,
  };
}

function getDecisionRequirements(
  risk: EventRisk,
  status: EventRiskStatus,
  note: string,
  effectiveOwnerUserId: string | null,
) {
  const noteError = note.trim()
    ? null
    : "Add a decision note explaining why you chose this option.";
  const issues: string[] = [];

  if (status !== "DISMISSED" && status !== "CLOSED" && !effectiveOwnerUserId) {
    issues.push(
      "Assign an accountable owner in Edit details before advancing this risk.",
    );
  }
  if (
    status === "ACTIVE" &&
    (risk.impact === "HIGH" || risk.impact === "CRITICAL") &&
    !risk.mitigation?.trim()
  ) {
    issues.push(
      "Add a treatment in Edit details before adding or reopening this high-impact risk.",
    );
  }
  if (
    status === "MONITORING" &&
    (!risk.mitigation?.trim() || !risk.reviewDueDate)
  ) {
    issues.push(
      "To monitor this risk, add a treatment and next review date in Edit details.",
    );
  }
  if (
    status === "ACCEPTED" &&
    (!risk.mitigation?.trim() || !risk.reviewDueDate)
  ) {
    issues.push(
      "To accept this risk, add a treatment and next review date in Edit details.",
    );
  }

  return { noteError, issues };
}

interface RiskDialogProperties extends Omit<
  RiskEditFieldsProperties,
  "draft" | "onChange"
> {
  readonly packageLeadOwnersReady: boolean;
  readonly risk: EventRisk | "new";
  readonly canManage: boolean;
  readonly canAccept: boolean;
  readonly personName: (id: string | null) => string;
  readonly packageName: (id: string | null) => string | null;
  readonly explainEvidence: (evidence: string) => string;
  readonly onClose: () => void;
  readonly onSave: (
    risk: EventRisk | "new",
    draft: EventRiskDraft,
  ) => Promise<EventRisk | null>;
  readonly onDecide: (
    risk: EventRisk,
    status: EventRiskStatus,
    note: string,
  ) => Promise<boolean>;
}

export function RiskDialog({
  risk,
  canManage,
  canAccept,
  personName,
  packageName,
  packageLeadOwners,
  packageLeadOwnersReady,
  explainEvidence,
  onClose,
  onSave,
  onDecide,
  ...editFields
}: RiskDialogProperties) {
  const [open, setOpen] = useState(true);
  const [mode, setMode] = useState<"review" | "edit" | "create">(
    risk === "new" ? "create" : "review",
  );
  const [draft, setDraft] = useState<EventRiskDraft>(() => draftFromRisk(risk));
  const [editSource, setEditSource] = useState<EventRisk | "new">(risk);
  const [savedRisk, setSavedRisk] = useState<EventRisk | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [decisionErrors, setDecisionErrors] = useState<readonly string[]>([]);
  const [decision, setDecision] = useState<EventRiskStatus | "">("");
  const [pending, setPending] = useState(false);
  const currentRisk =
    risk === "new"
      ? savedRisk
      : savedRisk && savedRisk.version >= risk.version
        ? savedRisk
        : risk;
  const currentOwnerUserId =
    currentRisk?.ownerUserId ??
    (currentRisk?.affectedPackageId
      ? packageLeadOwners[currentRisk.affectedPackageId]
      : null);
  const editing = mode !== "review" && canManage;
  const defaultedPackageIds = useRef(new Set<string>());
  const canEdit =
    canManage &&
    currentRisk?.status !== "CLOSED" &&
    currentRisk?.status !== "DISMISSED";
  const choices =
    currentRisk && canManage ? riskDecisionChoices(currentRisk, canAccept) : [];

  useEffect(() => {
    const packageId = draft.affectedPackageId;
    if (
      !editing ||
      !packageLeadOwnersReady ||
      !packageId ||
      defaultedPackageIds.current.has(packageId)
    ) {
      return;
    }

    defaultedPackageIds.current.add(packageId);
    const packageLeadUserId = packageLeadOwners[packageId];
    if (!draft.ownerUserId && packageLeadUserId) {
      setDraft((current) =>
        current.ownerUserId || current.affectedPackageId !== packageId
          ? current
          : { ...current, ownerUserId: packageLeadUserId },
      );
    }
  }, [
    draft.affectedPackageId,
    draft.ownerUserId,
    editing,
    packageLeadOwners,
    packageLeadOwnersReady,
  ]);

  const save = async () => {
    if (pending || !canManage) return;
    setPending(true);
    try {
      const updated = await onSave(editSource, draft);
      if (!updated) return;
      if (mode === "create") setOpen(false);
      else {
        setSavedRisk(updated);
        setMode("review");
      }
    } finally {
      setPending(false);
    }
  };

  const decide = async () => {
    if (!currentRisk || !decision || !choices.includes(decision) || pending)
      return;
    const requirements = getDecisionRequirements(
      currentRisk,
      decision,
      note,
      currentOwnerUserId ?? null,
    );
    setNoteError(requirements.noteError);
    setDecisionErrors(requirements.issues);
    if (requirements.noteError)
      document.getElementById("risk-decision-note")?.focus();
    if (requirements.noteError || requirements.issues.length) return;
    setPending(true);
    try {
      if (await onDecide(currentRisk, decision, note)) setOpen(false);
    } finally {
      setPending(false);
    }
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) setOpen(false);
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        onClose();
      }}
      title={
        editing
          ? mode === "create"
            ? "Record a risk"
            : "Edit risk details"
          : canManage
            ? "Review risk"
            : "Risk details"
      }
      description="Review the risk, update its details, and record a decision."
      showSeparators={false}
      className={cn("sm:max-w-3xl")}
      footer={
        <div
          className={cn("flex flex-wrap items-center justify-between gap-3")}
        >
          {editing ? (
            <>
              <ActionButton
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() =>
                  mode === "create" ? setOpen(false) : setMode("review")
                }
              >
                {mode === "create" ? "Cancel" : "Back to review"}
              </ActionButton>
              <ActionButton
                type="submit"
                form="risk-edit-form"
                size="sm"
                disabled={pending}
                isLoading={pending}
              >
                Save risk
              </ActionButton>
            </>
          ) : (
            <>
              {canEdit ? (
                <ActionButton
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  icon={<Icon name="Edit" size={15} />}
                  isLeftIconVisible
                  onClick={() => {
                    if (currentRisk) {
                      setEditSource(currentRisk);
                      const editDraft = draftFromRisk(currentRisk);
                      const packageLeadUserId = currentRisk.affectedPackageId
                        ? packageLeadOwners[currentRisk.affectedPackageId]
                        : undefined;
                      setDraft(
                        !editDraft.ownerUserId && packageLeadUserId
                          ? { ...editDraft, ownerUserId: packageLeadUserId }
                          : editDraft,
                      );
                      setMode("edit");
                    }
                  }}
                >
                  Edit details
                </ActionButton>
              ) : (
                <span />
              )}
              <div className={cn("flex flex-wrap items-center gap-2")}>
                <ActionButton
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => setOpen(false)}
                >
                  Done
                </ActionButton>
                {choices.length ? (
                  <ActionButton
                    type="button"
                    size="sm"
                    disabled={!decision || pending}
                    isLoading={pending}
                    onClick={decide}
                  >
                    {decision
                      ? riskDecisionLabel(
                          decision,
                          currentRisk?.status === "CANDIDATE",
                        )
                      : "Save decision"}
                  </ActionButton>
                ) : null}
              </div>
            </>
          )}
        </div>
      }
    >
      {editing ? (
        <form
          id="risk-edit-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <FormControlSet disabled={pending}>
            <RiskEditFields
              {...editFields}
              packageLeadOwners={packageLeadOwners}
              draft={draft}
              onChange={setDraft}
            />
          </FormControlSet>
        </form>
      ) : currentRisk ? (
        <RiskReviewContent
          risk={currentRisk}
          personName={personName(currentOwnerUserId ?? null)}
          packageName={packageName(currentRisk.affectedPackageId)}
          evidence={
            currentRisk.evidence ? explainEvidence(currentRisk.evidence) : null
          }
          choices={choices}
          decision={decision}
          note={note}
          noteError={noteError}
          decisionErrors={decisionErrors}
          pending={pending}
          onDecisionChange={(value) => {
            setDecision(value);
            setDecisionErrors([]);
          }}
          onNoteChange={(value) => {
            setNote(value);
            setNoteError(null);
          }}
        />
      ) : null}
    </AppDialog>
  );
}
