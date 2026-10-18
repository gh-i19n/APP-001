import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import { formatDateTime } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import type { CommercialGuardrail } from "../../types/coordination-commercial";

interface CommercialAuthoritySummaryProps {
  readonly guardrail: CommercialGuardrail;
  readonly canAmend: boolean;
  readonly conceptLocked: boolean;
  readonly reopening: boolean;
  readonly onAmend: () => void;
}

/**
 * Presents the confirmed Concept authority as one auditable record. Detailed
 * package allocations stay out of this projection because Coordination owns
 * the executable budget baseline.
 */
export function CommercialAuthoritySummary({
  guardrail,
  canAmend,
  conceptLocked,
  reopening,
  onAmend,
}: CommercialAuthoritySummaryProps) {
  const viewerTime = useViewerDateTimeContext();
  const headroom =
    guardrail.targetAmount == null
      ? null
      : guardrail.ceilingAmount - guardrail.targetAmount;

  return (
    <section
      aria-labelledby="confirmed-authority-heading"
      className={cn("overflow-hidden rounded-xl bg-surface border border-border")}
    >
      <header
        className={cn(
          "flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6",
        )}
      >
        <div className={cn("flex min-w-0 items-start gap-3")}>
          <span
            className={cn(
              "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-success-subtle text-success",
            )}
          >
            <Icon name="TickCircle" size={16} />
          </span>
          <div className={cn("min-w-0")}>
            {/* Section eyebrow: capitalize, not all-caps — all-caps is
                reserved for the page eyebrow above the h1. Keeps the success
                tone that signals the confirmed state. */}
            <p
              className={cn(
                "text-xs capitalize text-success",
              )}
            >
              Confirmed authority
            </p>
            <h2
              className={cn("mt-1 text-xl font-semibold text-foreground")}
              id="confirmed-authority-heading"
            >
              Coordination has a spending boundary
            </h2>
            <p className={cn("mt-1 text-xs text-foreground-muted/70")}>
              {guardrail.confirmedAt
                ? `Confirmed ${formatDateTime(guardrail.confirmedAt, viewerTime)}`
                : "Recorded on the Concept baseline"}
            </p>
          </div>
        </div>
        {canAmend && !conceptLocked ? (
          <MainButton
            isDisabled={reopening}
            onClick={onAmend}
            size="sm"
            variant="outline"
          >
            {reopening ? "Reopening…" : "Amend budget estimate"}
          </MainButton>
        ) : null}
      </header>

      <dl
        className={cn(
          "grid border-y border-border bg-surface-subtle/50 sm:grid-cols-3",
        )}
      >
        <div className={cn("px-5 py-4 sm:px-6")}>
          <dt className={cn("text-xs text-foreground-muted")}>
            Working target
          </dt>
          <dd className={cn("mt-1 text-lg font-semibold text-foreground")}>
            {guardrail.targetAmount == null ? (
              "Not recorded"
            ) : (
              <NumericText>
                {formatCurrency(guardrail.targetAmount, guardrail.currency)}
              </NumericText>
            )}
          </dd>
        </div>
        <div
          className={cn(
            "border-t border-border px-5 py-4 sm:border-l sm:border-t-0 sm:px-6",
          )}
        >
          <dt className={cn("text-xs text-foreground-muted")}>
            Approved maximum
          </dt>
          <dd className={cn("mt-1 text-lg font-semibold text-foreground")}>
            <NumericText>
              {formatCurrency(guardrail.ceilingAmount, guardrail.currency)}
            </NumericText>
          </dd>
        </div>
        <div
          className={cn(
            "border-t border-border px-5 py-4 sm:border-l sm:border-t-0 sm:px-6",
          )}
        >
          <dt className={cn("text-xs text-foreground-muted")}>
            Planning headroom
          </dt>
          <dd className={cn("mt-1 text-lg font-semibold text-foreground")}>
            <NumericText>
              {formatCurrency(headroom ?? 0, guardrail.currency)}
            </NumericText>
          </dd>
        </div>
      </dl>

      <div className={cn("px-5 py-5 sm:px-6")}>
        <h3 className={cn("text-sm font-semibold text-foreground")}>
          Commercial basis
        </h3>
        <p
          className={cn(
            "mt-2 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted",
          )}
        >
          {guardrail.assumptions ||
            "No inclusions, exclusions, or commercial assumptions were recorded."}
        </p>

        <InlineNotice
          className={cn("mt-5")}
          icon={<Icon name="ArrowRight" size={14} />}
          title="What happens next"
          tone="info"
        >
          Coordination can turn the approved Concept into delivery packages and
          allocate work without exceeding this ceiling.
        </InlineNotice>

        {conceptLocked ? (
          <p className={cn("mt-4 text-xs text-foreground-muted")}>
            Reopen the approved Concept before changing this authority.
          </p>
        ) : null}
      </div>
    </section>
  );
}
