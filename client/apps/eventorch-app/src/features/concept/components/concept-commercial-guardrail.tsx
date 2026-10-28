"use client";

import {
  useConfirmCommercialGuardrailMutation,
  useReopenCommercialGuardrailMutation,
  useSaveCommercialGuardrailMutation,
} from "@/features/budgeting/hooks/use-planning";
import { CommercialAuthoritySummary } from "@/features/concept/components/commercial-authority-summary";
import {
  ConceptCommercialError,
  ConceptCommercialLoading,
} from "@/features/concept/components/concept-commercial-states";
import { useBriefUnderstanding } from "@/features/concept/hooks/use-planning";
import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { SuccessModal } from "@eventorch/ui/components/success-modal";
import { cn, formatCurrency, formatNumber } from "@eventorch/ui/lib/utils";
import {
  FormControl,
  FormControlDescription,
  FormControlError,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface ConceptCommercialGuardrailProps {
  readonly eventId: string;
}

interface BudgetEstimateSuccessDialogProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

function BudgetEstimateSuccessDialog({
  eventId,
  open,
  onOpenChange,
}: BudgetEstimateSuccessDialogProps) {
  const router = useRouter();

  const description =
    "Your spending authority is saved. Continue to Concept Approval to review the planning package and prepare it for client approval.";

  return (
    <SuccessModal
      description={description}
      actions={
        <>
          <ActionButton
            className="min-h-11 sm:min-h-9"
            onClick={() => onOpenChange(false)}
            size="default"
            type="button"
            variant="outline"
          >
            Stay on Budget Estimate
          </ActionButton>
          <ActionButton
            className="min-h-11 sm:min-h-9"
            onClick={() => {
              onOpenChange(false);
              router.push(`/events/${eventId}/concept/approval`);
            }}
            size="default"
            type="button"
            variant="primary"
          >
            Continue to Concept Approval
            <Icon className="ml-2" name="ArrowRight" size={14} />
          </ActionButton>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title="Budget estimate saved"
    />
  );
}

/** Shows a known amount even when the Brief has not stated its currency. */
function displayMoney(amount: number | null, currency: string | null): string {
  if (amount == null) return "Not recorded";
  return currency ? formatCurrency(amount, currency) : formatNumber(amount);
}

function readBriefBudgetAmount(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value !== "string") return null;

  const match = value
    .trim()
    .match(
      /^(?:(?:[A-Z]{3}|[₦£€$¥])\s*)?([+]?(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?(?:e[+-]?[0-9]+)?)(?:\s*(?:thousand|million|billion|k|m|bn))?(?:\s*[A-Z]{3})?$/i,
    );
  if (!match) return null;

  const amount = Number(match[1].replaceAll(",", ""));
  const unit = value
    .trim()
    .match(/\s*(thousand|million|billion|k|m|bn)(?:\s*[A-Z]{3})?$/i)?.[1]
    ?.toLowerCase();
  const multiplier =
    unit === "thousand" || unit === "k"
      ? 1_000
      : unit === "million" || unit === "m"
        ? 1_000_000
        : unit === "billion" || unit === "bn"
          ? 1_000_000_000
          : 1;
  const normalized = amount * multiplier;
  return Number.isFinite(normalized) ? normalized : null;
}

function readBriefBudgetCurrency(
  budget: Record<string, unknown> | null,
): string | null {
  const stated =
    typeof budget?.currency === "string" ? budget.currency.trim() : "";
  if (stated) {
    try {
      return (
        new Intl.NumberFormat("en-GB", {
          style: "currency",
          currency: stated.toUpperCase(),
        }).resolvedOptions().currency ?? null
      );
    } catch {
      return null;
    }
  }

  // Recover only unambiguous currency markers explicitly included with the amount.
  const total = typeof budget?.total === "string" ? budget.total.trim() : "";
  const code = total.match(/(?:^|\s)([A-Z]{3})(?:\s|$)/i)?.[1];
  if (code) {
    try {
      return (
        new Intl.NumberFormat("en-GB", {
          style: "currency",
          currency: code.toUpperCase(),
        }).resolvedOptions().currency ?? null
      );
    } catch {
      return null;
    }
  }
  if (total.startsWith("₦")) return "NGN";
  if (total.startsWith("£")) return "GBP";
  if (total.startsWith("€")) return "EUR";
  return null;
}

/**
 * Owns the complete Concept commercial-authority journey. It intentionally
 * captures only the client's working target, maximum ceiling, and assumptions;
 * package-level costing remains in Coordination under ADR-020.
 */
export function ConceptCommercialGuardrail({
  eventId,
}: ConceptCommercialGuardrailProps) {
  const workspaceQuery = useCoordinationCommercialWorkspace(eventId);
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const overview = snapshotQuery.data?.overview;
  const understandingQuery = useBriefUnderstanding(overview?.planId);
  const authorization = useEventAuthorization(eventId);
  const save = useSaveCommercialGuardrailMutation(eventId);
  const confirm = useConfirmCommercialGuardrailMutation(eventId);
  const reopen = useReopenCommercialGuardrailMutation(eventId);
  const guardrail = workspaceQuery.data?.guardrail;
  const conceptLocked = overview?.conceptLocked ?? false;
  const [ceiling, setCeiling] = useState("");
  const [assumptions, setAssumptions] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);

  // The API protects these mutations with MANAGE_COMMERCIALS, so the view uses
  // the same authority instead of presenting controls that would return 403.
  const canManageCommercials = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "MANAGE_COMMERCIALS",
  );

  // A confirmed record keeps its frozen values. Draft estimates read their
  // target and currency from the Brief Understanding, the commercial source.
  const confirmed = guardrail?.status === "CONFIRMED";
  const needsBriefBudget = !confirmed;
  const briefBudget = understandingQuery.data?.content.budget ?? null;
  const currency = confirmed
    ? guardrail.currency
    : readBriefBudgetCurrency(briefBudget);
  const targetAmount = confirmed
    ? guardrail.targetAmount
    : readBriefBudgetAmount(briefBudget?.total);

  /** Hydrates a draft or reopened authority from its latest server record. */
  useEffect(() => {
    if (!guardrail) return;
    setCeiling(String(guardrail.ceilingAmount));
    setAssumptions(guardrail.assumptions ?? "");
  }, [guardrail]);

  const numericCeiling = Number(ceiling);
  const ceilingIsPositive =
    ceiling.trim().length > 0 &&
    Number.isFinite(numericCeiling) &&
    numericCeiling > 0;
  const ceilingBelowTarget =
    ceilingIsPositive && targetAmount != null && numericCeiling < targetAmount;
  const authorityHeadroom =
    ceilingIsPositive && targetAmount != null
      ? numericCeiling - targetAmount
      : null;
  const currencyMissing = !currency;
  const readOnly = conceptLocked || !canManageCommercials;
  const canSave =
    !readOnly &&
    !currencyMissing &&
    ceilingIsPositive &&
    !ceilingBelowTarget &&
    !save.isPending &&
    !confirm.isPending;

  /** Saves the visible values, then confirms the same persisted record. */
  function confirmBoundary() {
    if (!currency || !canSave) return;
    save.mutate(
      {
        currency,
        targetAmount: targetAmount ?? undefined,
        ceilingAmount: numericCeiling,
        assumptions: assumptions.trim() || undefined,
      },
      {
        onSuccess: () =>
          confirm.mutate(undefined, {
            onSuccess: () => {
              setConfirmOpen(false);
              setSuccessDialogOpen(true);
            },
            onError: (requestError) =>
              feedback.error(
                requestError,
                "Unable to confirm the budget estimate.",
              ),
          }),
        onError: (requestError) =>
          feedback.error(
            requestError,
            "Unable to save the budget estimate before confirming it.",
          ),
      },
    );
  }

  /** Reopens a confirmed authority only after the planner acknowledges the consequence. */
  function reopenBoundary() {
    reopen.mutate(undefined, {
      onSuccess: () => {
        setReopenOpen(false);
        feedback.success(
          "Budget estimate reopened",
          "Update the authority and save it again before Concept approval.",
        );
      },
      onError: (requestError) =>
        feedback.error(requestError, "Unable to reopen the budget estimate."),
    });
  }

  /** Retries every read that contributes to this composite commercial view. */
  function retryWorkspace() {
    void workspaceQuery.refetch();
    void snapshotQuery.refetch();
    void understandingQuery.refetch();
    void authorization.refetch();
  }

  if (
    workspaceQuery.isPending ||
    snapshotQuery.isPending ||
    (needsBriefBudget &&
      Boolean(overview?.planId) &&
      understandingQuery.isPending) ||
    authorization.isPending
  ) {
    return <ConceptCommercialLoading />;
  }

  if (
    workspaceQuery.isError ||
    snapshotQuery.isError ||
    (needsBriefBudget && understandingQuery.isError) ||
    authorization.isError
  ) {
    return <ConceptCommercialError onRetry={retryWorkspace} />;
  }

  if (guardrail && confirmed) {
    return (
      <>
        <CommercialAuthoritySummary
          canAmend={canManageCommercials}
          conceptLocked={conceptLocked}
          guardrail={guardrail}
          onAmend={() => setReopenOpen(true)}
          reopening={reopen.isPending}
        />
        <ConfirmDialog
          confirmLabel="Reopen estimate"
          description="The confirmed spending authority will return to draft. Coordination should not plan new commitments until the amended estimate is saved again."
          isPending={reopen.isPending}
          onConfirm={reopenBoundary}
          onOpenChange={setReopenOpen}
          open={reopenOpen}
          pendingLabel="Reopening…"
          title="Amend this budget estimate?"
        />
        <BudgetEstimateSuccessDialog
          eventId={eventId}
          onOpenChange={setSuccessDialogOpen}
          open={successDialogOpen}
        />
      </>
    );
  }

  return (
    <>
      <div className={cn("grid gap-6 lg:grid-cols-4")}>
        <section
          aria-labelledby="authority-form-heading"
          className={cn(
            "rounded-xl bg-surface p-5 border border-border sm:p-6 lg:col-span-3",
          )}
        >
          <header className={cn("max-w-2xl")}>
            {/* Section eyebrow: capitalize, not all-caps — all-caps is reserved
                for the page eyebrow above the h1 (see typography.tsx). */}
            {/* <p
              className={cn(
                "text-xs text-primary",
              )}
            >
              {guardrail ? "Draft authority" : "Commercial boundary"}
            </p> */}
            {/* Section heading sits at text-xl; text-2xl is reserved for a
                page's single focal hero title, which this working form is not. */}
            <h2
              className={cn("mt-2 text-xl font-semibold text-foreground")}
              id="authority-form-heading"
            >
              Set the spending authority
            </h2>
            <p
              className={cn(
                "mt-2 max-w-xl text-sm leading-relaxed text-foreground-muted",
              )}
            >
              Record the maximum the client has authorized. Coordination will
              later decide how that authority is allocated across delivery
              packages.
            </p>
          </header>

          {readOnly ? (
            <InlineNotice
              className={cn("mt-6")}
              title={
                conceptLocked
                  ? "The approved Concept is locked"
                  : "Commercial authority is read-only"
              }
              tone="info"
            >
              {conceptLocked
                ? "Reopen the Concept before changing its budget estimate."
                : "Only a planner with commercial authority can set this boundary."}
            </InlineNotice>
          ) : null}

          <dl
            className={cn(
              "mt-7 grid overflow-hidden rounded-lg bg-surface-subtle/60 sm:grid-cols-2",
            )}
          >
            <div className={cn("px-4 py-3.5")}>
              <dt className={cn("text-xs text-foreground-muted")}>
                Planning currency
              </dt>
              <dd className={cn("mt-1 text-sm font-semibold text-foreground")}>
                {currency ?? "Not recorded"}
              </dd>
            </div>
            <div
              className={cn(
                "border-t border-border px-4 py-3.5 sm:border-l sm:border-t-0",
              )}
            >
              <dt className={cn("text-xs text-foreground-muted")}>
                Working target from Brief
              </dt>
              <dd className={cn("mt-1 text-sm font-semibold text-foreground")}>
                <NumericText>
                  {displayMoney(targetAmount, currency)}
                </NumericText>
              </dd>
            </div>
          </dl>

          {currencyMissing || targetAmount == null ? (
            <InlineNotice
              className={cn("mt-5")}
              title="Complete the commercial facts in the Brief"
              tone="info"
            >
              <InlineNoticeDescription className={cn("mt-1")}>
                {currencyMissing
                  ? "A planning currency is required before this authority can be saved. "
                  : "A working target makes the approved headroom visible, but the maximum can still be recorded. "}
                <ActionButton
                  type="button"
                  className={cn(
                    "h-auto p-0 align-baseline font-medium text-primary underline-offset-4 hover:underline",
                  )}
                  href={`/events/${eventId}/concept/brief`}
                  variant="link"
                >
                  Review the Brief
                </ActionButton>
              </InlineNoticeDescription>
            </InlineNotice>
          ) : null}

          <div className={cn("mt-7 space-y-6")}>
            <FormControl data-invalid={ceilingBelowTarget || undefined}>
              <FormControlLabel
                htmlFor="guardrail-ceiling"
                className="text-foreground"
              >
                Approved maximum ceiling
              </FormControlLabel>
              <div className={cn("relative")}>
                <span
                  className={cn(
                    "pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-semibold text-foreground-muted",
                  )}
                >
                  {currency ?? "—"}
                </span>
                <TextInput
                  aria-describedby="guardrail-ceiling-help"
                  aria-invalid={ceilingBelowTarget || undefined}
                  className={cn(
                    "pl-14 font-mono text-base font-medium tabular-nums",
                  )}
                  disabled={readOnly || currencyMissing}
                  id="guardrail-ceiling"
                  min={targetAmount ?? 0}
                  onChange={(event) => setCeiling(event.target.value)}
                  placeholder="0"
                  type="number"
                  value={ceiling}
                />
              </div>
              {ceilingBelowTarget ? (
                <FormControlError>
                  The approved maximum must be at least the working target of{" "}
                  <NumericText>
                    {displayMoney(targetAmount, currency)}
                  </NumericText>
                  .
                </FormControlError>
              ) : (
                <FormControlDescription
                  id="guardrail-ceiling-help"
                  className="text-xs font-normal text-info/70 flex items-center gap-1"
                >
                  <Icon name="Info" size={14} />
                  <span>
                    The hard limit Coordination must stay within before seeking
                    additional authority.
                  </span>
                </FormControlDescription>
              )}
            </FormControl>

            <FormControl>
              <FormControlLabel
                htmlFor="guardrail-assumptions"
                className="text-foreground"
              >
                Inclusions, exclusions and assumptions
              </FormControlLabel>
              <TextAreaInput
                className="placeholder:text-foreground-muted/50"
                disabled={readOnly}
                id="guardrail-assumptions"
                onChange={(event) => setAssumptions(event.target.value)}
                placeholder="For example: includes taxes and agency fees; excludes client-direct travel and sponsored venue value."
                rows={5}
                value={assumptions}
              />
              <FormControlDescription className="text-xs font-normal text-info/70 flex items-center gap-1">
                <Icon name="Info" size={14} />
                <span>
                  Capture what this authority covers so scope disputes can be
                  resolved against the approved Concept later.
                </span>
              </FormControlDescription>
            </FormControl>
          </div>

          <footer className={cn("mt-7 border-t border-border/50 pt-5")}>
            {canManageCommercials && !conceptLocked ? (
              <div
                className={cn(
                  "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
                )}
              >
                {!ceilingIsPositive ? (
                  <span className={cn("text-xs text-foreground-muted")}>
                    Enter the approved maximum to continue.
                  </span>
                ) : null}
                <ActionButton
                  type="button"
                  className={cn("sm:ml-auto")}
                  isDisabled={!canSave}
                  onClick={() => setConfirmOpen(true)}
                >
                  Save budget estimate
                </ActionButton>
              </div>
            ) : null}
          </footer>
        </section>

        <aside
          aria-labelledby="authority-preview-heading"
          className={cn(
            "h-fit rounded-xl bg-surface p-5 border border-border lg:sticky lg:top-6",
          )}
        >
          <h2
            className={cn("mt-2 text-lg font-semibold text-foreground")}
            id="authority-preview-heading"
          >
            Planning boundary
          </h2>

          <dl className={cn("mt-5 space-y-2")}>
            <div className={cn("rounded-md bg-surface-subtle p-3")}>
              <dt className={cn("text-xs text-foreground-muted")}>
                Working target
              </dt>
              <dd className={cn("mt-1 text-base font-semibold text-success")}>
                <NumericText>
                  {displayMoney(targetAmount, currency)}
                </NumericText>
              </dd>
            </div>
            <div className={cn("rounded-md bg-surface-subtle p-3")}>
              <dt className={cn("text-xs text-foreground-muted")}>
                Approved maximum
              </dt>
              <dd
                className={cn(
                  "mt-1 text-base font-semibold",
                  ceilingIsPositive && currency
                    ? "text-foreground"
                    : "text-warning",
                )}
              >
                {ceilingIsPositive && currency ? (
                  <NumericText>
                    {formatCurrency(numericCeiling, currency)}
                  </NumericText>
                ) : (
                  "Awaiting input"
                )}
              </dd>
            </div>
            <div className={cn("rounded-md bg-surface-subtle p-3")}>
              <dt className={cn("text-xs text-foreground-muted")}>
                Planning headroom
              </dt>
              <dd
                className={cn(
                  "mt-1 text-base font-semibold",
                  authorityHeadroom != null && authorityHeadroom < 0
                    ? "text-danger"
                    : "text-foreground",
                )}
              >
                {currency ? (
                  <NumericText>
                    {formatCurrency(authorityHeadroom ?? 0, currency)}
                  </NumericText>
                ) : (
                  <NumericText>
                    {formatNumber(authorityHeadroom ?? 0)}
                  </NumericText>
                )}
              </dd>
            </div>
          </dl>

          <p
            className={cn(
              "mt-5 flex items-start gap-2 text-xs leading-relaxed text-foreground-muted",
            )}
          >
            <Icon
              className={cn("mt-0.5 shrink-0 text-foreground-muted")}
              name="Info"
              size={14}
            />
            <span>
              This is spending authority, not a line-item budget. Package
              estimates, supplier quotes and commitments begin in Coordination.
            </span>
          </p>
        </aside>
      </div>

      <ConfirmDialog
        confirmLabel="Save budget estimate"
        description="Coordination will plan delivery packages against this authority. Saving records it on the Concept baseline."
        isPending={save.isPending || confirm.isPending}
        onConfirm={confirmBoundary}
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
        pendingLabel="Saving…"
        title="Save this budget estimate?"
      >
        <dl
          className={cn(
            "grid overflow-hidden rounded-lg bg-surface-subtle sm:grid-cols-3",
          )}
        >
          <div className={cn("p-3")}>
            <dt className={cn("text-xs text-foreground-muted")}>
              Working target
            </dt>
            <dd className={cn("mt-1 text-sm font-semibold text-foreground")}>
              <NumericText>{displayMoney(targetAmount, currency)}</NumericText>
            </dd>
          </div>
          <div
            className={cn(
              "border-t border-border p-3 sm:border-l sm:border-t-0",
            )}
          >
            <dt className={cn("text-xs text-foreground-muted")}>
              Approved maximum
            </dt>
            <dd className={cn("mt-1 text-sm font-semibold text-foreground")}>
              {currency ? (
                <NumericText>
                  {formatCurrency(numericCeiling, currency)}
                </NumericText>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div
            className={cn(
              "border-t border-border p-3 sm:border-l sm:border-t-0",
            )}
          >
            <dt className={cn("text-xs text-foreground-muted")}>
              Planning headroom
            </dt>
            <dd className={cn("mt-1 text-sm font-semibold text-foreground")}>
              {currency ? (
                <NumericText>
                  {formatCurrency(authorityHeadroom ?? 0, currency)}
                </NumericText>
              ) : (
                <NumericText>
                  {formatNumber(authorityHeadroom ?? 0)}
                </NumericText>
              )}
            </dd>
          </div>
        </dl>
        {!assumptions.trim() ? (
          <InlineNotice
            className={cn("mt-3")}
            title="No commercial assumptions recorded"
            tone="info"
          >
            Assumptions provide the evidence for resolving scope disputes later.
            You can still save without them.
          </InlineNotice>
        ) : null}
      </ConfirmDialog>
      <BudgetEstimateSuccessDialog
        eventId={eventId}
        onOpenChange={setSuccessDialogOpen}
        open={successDialogOpen}
      />
    </>
  );
}
