"use client";

import {
  UnderstandingFieldList,
  hasValue,
} from "@eventorch/event-documents/components/understanding-field-list";
import { Icon } from "@eventorch/icons";
import { cn, formatCurrency, formatNumber } from "@eventorch/ui/lib/utils";
import {
  ContentPanel,
  ContentPanelBody,
} from "@eventorch/ui/components/content-panel";

interface BudgetUnderstandingViewProperties {
  readonly budget: Record<string, unknown>;
}

const HANDLED_KEYS = new Set([
  "total",
  "currency",
  "isInclusiveOfVat",
  "notes",
  "categories",
  "source",
]);

function budgetAmount(total: unknown, currency: unknown): string {
  const amount =
    typeof total === "number"
      ? total
      : typeof total === "string" && total.trim() !== ""
        ? Number(total)
        : NaN;
  if (!Number.isFinite(amount)) return "Not captured";
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) {
    return formatNumber(amount);
  }
  return formatCurrency(amount, currency);
}

/** Gives the budget a clear amount and tax context without a separate dashboard. */
export function BudgetUnderstandingView({
  budget,
}: BudgetUnderstandingViewProperties) {
  if (!hasValue(budget)) {
    return (
      <p className="text-sm text-foreground-muted">
        Not captured in the brief.
      </p>
    );
  }

  const amount = budgetAmount(budget.total, budget.currency);
  const currency =
    typeof budget.currency === "string" && budget.currency.trim() !== ""
      ? budget.currency.trim()
      : null;
  const notes =
    typeof budget.notes === "string" && budget.notes.trim() !== ""
      ? budget.notes.trim()
      : null;
  const source =
    typeof budget.source === "string" && budget.source.trim() !== ""
      ? budget.source.trim()
      : null;
  const categories = Array.isArray(budget.categories)
    ? budget.categories.filter(
        (item): item is string =>
          typeof item === "string" && item.trim() !== "",
      )
    : [];
  const extra = Object.fromEntries(
    Object.entries(budget).filter(([key]) => !HANDLED_KEYS.has(key)),
  );
  const vatIncluded = budget.isInclusiveOfVat === true;

  return (
    <ContentPanel className="gap-0 py-0">
      <ContentPanelBody className="space-y-5 px-5 py-5">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="rounded-md bg-surface-subtle px-4 py-3">
            <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
              <Icon aria-hidden name="Wallet" size={13} />
              Planning budget
            </p>
            <p className="m-0 mt-1 text-xl font-semibold tabular-nums text-foreground">
              {amount}
            </p>
            {amount === "Not captured" && currency ? (
              <p className="m-0 mt-1 text-xs text-foreground-muted">
                Currency: {currency}
              </p>
            ) : null}
          </div>
          {typeof budget.isInclusiveOfVat === "boolean" ? (
            <div
              className={cn(
                "rounded-md px-4 py-3",
                vatIncluded ? "bg-success-subtle" : "bg-warning-subtle",
              )}
            >
              <p
                className={cn(
                  "m-0 flex items-center gap-1.5 text-xs font-medium",
                  vatIncluded ? "text-success" : "text-warning",
                )}
              >
                <Icon
                  aria-hidden
                  name={vatIncluded ? "TickCircle" : "Warning2"}
                  size={13}
                />
                VAT
              </p>
              <p
                className={cn(
                  "m-0 mt-1 text-sm font-medium",
                  vatIncluded ? "text-success" : "text-warning",
                )}
              >
                {budget.isInclusiveOfVat
                  ? "Included in budget"
                  : "Not included in budget"}
              </p>
            </div>
          ) : null}
        </div>

        {notes ? (
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Icon
                aria-hidden
                className="text-foreground-muted"
                name="DocumentText"
                size={13}
              />
              Budget notes
            </p>
            <p className="m-0 text-[13px] leading-relaxed text-foreground-muted">
              {notes}
            </p>
          </div>
        ) : null}

        {categories.length > 0 ? (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Icon
                aria-hidden
                className="text-foreground-muted"
                name="Briefcase"
                size={13}
              />
              Budget areas ({categories.length})
            </p>
            <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
              {categories.map((category, index) => (
                <li
                  className="rounded-md bg-surface-subtle px-3 py-2 text-[13px] leading-relaxed text-foreground-muted"
                  key={`${category}-${index}`}
                >
                  {category}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {Object.values(extra).some(hasValue) ? (
          <UnderstandingFieldList layout="two-column" value={extra} />
        ) : null}
        {source ? (
          <p className="m-0 flex items-center gap-1.5 text-xs text-foreground-muted">
            <Icon aria-hidden name="Info" size={13} />
            Budget source: {source}
          </p>
        ) : null}
      </ContentPanelBody>
    </ContentPanel>
  );
}
