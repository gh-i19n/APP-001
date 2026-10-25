"use client";

import type {
  DeliveryPackage,
  ServiceEngagement,
} from "@eventorch/api/contracts/coordination-commercial";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { cn } from "@eventorch/ui/lib/utils";

/** Formats a commercial figure with the given currency, no decimals. */
function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

export interface ServiceIdentityHeaderProps {
  /** The service being sourced or delivered. */
  readonly engagement: ServiceEngagement;
  /** The delivery package that owns this service (its accountability home). */
  readonly deliveryPackage: DeliveryPackage;
  /** Currency for the estimate, resolved from the commercial workspace. */
  readonly currency: string;
  /** Extra classes for the caller (e.g. spacing in a page header). */
  readonly className?: string;
}

/**
 * The shared identity block for one service: the owning package, the service
 * name, its estimate, and its brief. This is the single source of truth for how
 * a service announces itself — both the Vendors sourcing panel and the
 * single-service Service Workspace render this exact block, so the two surfaces
 * never drift apart. An un-costed service (null or 0) shows its estimate in the
 * danger tone with a "needs estimate" hint, the same treatment the Services
 * register uses, because an un-estimated need is a gap the planner must close.
 */
export function ServiceIdentityHeader({
  engagement,
  deliveryPackage,
  currency,
  className,
}: ServiceIdentityHeaderProps) {
  const uncosted = !engagement.estimatedAmount;
  return (
    <div className={cn(className)}>
      <p
        className={cn(
          "m-0 text-xs font-semibold capitalize tracking-widest text-primary",
        )}
      >
        {deliveryPackage.name}
      </p>
      <div
        className={cn(
          "mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1",
        )}
      >
        <h2
          className={cn(
            "m-0 text-2xl font-semibold tracking-tight text-foreground",
          )}
        >
          {engagement.name}
        </h2>
        <p
          className={cn(
            "m-0 text-sm font-semibold",
            uncosted ? "text-danger" : "text-foreground",
          )}
        >
          <NumericText>
            {formatMoney(engagement.estimatedAmount, currency)}
          </NumericText>
          <span
            className={cn(
              "ml-1 text-xs font-normal",
              uncosted ? "text-danger" : "text-foreground-muted",
            )}
          >
            {uncosted ? "needs estimate" : "estimated"}
          </span>
        </p>
      </div>
      <p
        className={cn(
          "m-0 mt-3 max-w-2xl text-sm leading-relaxed text-foreground-muted",
        )}
      >
        {engagement.brief}
      </p>
    </div>
  );
}
