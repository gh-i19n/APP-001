"use client";

import { DELIVERY_STRATEGY_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import type { DeliveryPackage } from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { DetailDisclosure } from "@eventorch/ui/components/detail-disclosure";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { RecordFacts } from "@eventorch/ui/components/record-facts";
import { cn } from "@eventorch/ui/lib/utils";
import {
  formatMoney,
  getCoordinatorLabel,
  type getServiceAction,
  type ServiceNeed,
} from "../utilities/service-register-model";
import { ServiceRegisterRow } from "./service-register-row";

interface ServiceRegisterPackageProps {
  readonly deliveryPackage: DeliveryPackage;
  readonly needs: readonly ServiceNeed[];
  readonly currency: string;
  readonly ownerName: string | null;
  readonly masterPlanHref: string | null;
  readonly workspaceHref: (need: ServiceNeed) => string | null;
  readonly packageHref: (need: ServiceNeed) => string | null;
  readonly actionFor: (
    need: ServiceNeed,
  ) => ReturnType<typeof getServiceAction>;
  readonly teamById: ReadonlyMap<string, string>;
  readonly teamLoading: boolean;
  readonly teamError: boolean;
  readonly search: string;
}

/** Groups service actions under their accountable package, with financial context on demand. */
export function ServiceRegisterPackage({
  deliveryPackage,
  needs,
  currency,
  ownerName,
  masterPlanHref,
  workspaceHref,
  packageHref,
  actionFor,
  teamById,
  teamLoading,
  teamError,
  search,
}: ServiceRegisterPackageProps) {
  const subtotal = needs.reduce(
    (sum, need) => sum + (need.engagement.estimatedAmount ?? 0),
    0,
  );
  const hasLead = deliveryPackage.packageTeam.some(
    (member) => member.role === "ACCOUNTABLE",
  );
  const leadLabel =
    ownerName ??
    (teamLoading
      ? "Loading name"
      : teamError
        ? "Name unavailable"
        : hasLead
          ? "Assigned"
          : "Not assigned");
  const position = deliveryPackage.commercialPosition;
  const revealMatchingDetails = Boolean(
    search && deliveryPackage.packageCode.toLocaleLowerCase().includes(search),
  );

  return (
    <section
      aria-labelledby={`service-package-${deliveryPackage.id}`}
      className={cn(
        "@container/service-register mt-6 overflow-hidden rounded-lg border border-border bg-surface",
      )}
    >
      <DetailDisclosure
        key={revealMatchingDetails ? "matching-details" : "details"}
        accessibleLabel={`Package details for ${deliveryPackage.name}`}
        className={cn("bg-surface-subtle px-5 py-3")}
        defaultOpen={revealMatchingDetails}
        label="Package details"
        summary={
          <div className={cn("flex min-w-0 items-start gap-3")}>
            <Icon
              aria-hidden="true"
              className={cn("mt-0.5 shrink-0 text-foreground-muted")}
              name="Briefcase"
              size={16}
            />
            <div className={cn("min-w-0")}>
              <h2
                className={cn(
                  "m-0 break-words text-sm font-semibold text-foreground",
                )}
                id={`service-package-${deliveryPackage.id}`}
              >
                {masterPlanHref ? (
                  <a
                    className={cn(
                      "rounded-sm text-inherit no-underline hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                    href={masterPlanHref}
                  >
                    {deliveryPackage.name}
                  </a>
                ) : (
                  deliveryPackage.name
                )}
              </h2>
              <div
                className={cn(
                  "mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground-muted",
                )}
              >
                <span>Package lead: {leadLabel}</span>
                <span>
                  <NumericText>{String(needs.length)}</NumericText>{" "}
                  {needs.length === 1 ? "service" : "services"} shown
                </span>
              </div>
            </div>
          </div>
        }
      >
        <RecordFacts
          columns={3}
          facts={[
            {
              label: "Package reference",
              value: <NumericText>{deliveryPackage.packageCode}</NumericText>,
            },
            {
              label: "Delivery approach",
              value: DELIVERY_STRATEGY_LABELS[deliveryPackage.deliveryStrategy],
            },
            {
              label: "Shown service estimates",
              value: (
                <NumericText>{formatMoney(subtotal, currency)}</NumericText>
              ),
            },
            {
              label: "Package forecast",
              value: position ? (
                <NumericText>
                  {formatMoney(position.forecast, currency)}
                </NumericText>
              ) : (
                "Not available"
              ),
            },
            {
              label: "Package funding",
              value: position ? (
                <NumericText>
                  {formatMoney(position.funding, currency)}
                </NumericText>
              ) : (
                "Not available"
              ),
            },
          ]}
        />
      </DetailDisclosure>
      <div className={cn("space-y-8 px-5 py-4")}>
        {needs.map((need) => (
          <ServiceRegisterRow
            key={need.engagement.id}
            action={actionFor(need)}
            coordinatorLabel={getCoordinatorLabel(
              need,
              teamById,
              teamLoading,
              teamError,
            )}
            currency={currency}
            need={need}
            packageHref={packageHref(need)}
            search={search}
            sourceHref={workspaceHref(need)}
          />
        ))}
      </div>
    </section>
  );
}
