"use client";

import { eventCoverageLabel } from "@/features/delivery-packages/utilities/package-schedule-phase";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { DetailDisclosure } from "@eventorch/ui/components/detail-disclosure";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { RecordFacts } from "@eventorch/ui/components/record-facts";
import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  formatDate,
  formatMoney,
  getRegisterPhase,
  getRegisterStatusLabel,
  PHASE_BADGE_VARIANT,
  serviceNeedsEstimate,
  type getServiceAction,
  type ServiceNeed,
} from "../utilities/service-register-model";

interface ServiceRegisterRowProps {
  readonly need: ServiceNeed;
  readonly currency: string;
  readonly sourceHref: string | null;
  readonly packageHref: string | null;
  readonly action: ReturnType<typeof getServiceAction>;
  readonly coordinatorLabel: string;
  readonly search: string;
}

/** Keeps the service's next step visible while its supporting context is on demand. */
export function ServiceRegisterRow({
  need,
  currency,
  sourceHref,
  packageHref,
  action,
  coordinatorLabel,
  search,
}: ServiceRegisterRowProps) {
  const { engagement } = need;
  const phase = getRegisterPhase(need);
  const target = formatDate(engagement.targetDeliveryDate);
  const uncosted = serviceNeedsEstimate(need);
  const revealMatchingDetails = Boolean(
    search &&
    [engagement.brief, coordinatorLabel].some((value) =>
      value.toLocaleLowerCase().includes(search),
    ),
  );

  return (
    <article
      aria-labelledby={`service-register-${engagement.id}`}
      className={cn("min-w-0")}
    >
      <div
        className={cn(
          "flex min-w-0 flex-col gap-4 @3xl/service-register:flex-row @3xl/service-register:items-start",
        )}
      >
        <div className={cn("min-w-0 flex-1")}>
          <h3
            className={cn(
              "m-0 break-words text-sm font-semibold text-foreground",
            )}
            id={`service-register-${engagement.id}`}
          >
            {sourceHref ? (
              <a
                className={cn(
                  "rounded-sm text-inherit hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                )}
                href={sourceHref}
              >
                {engagement.name}
              </a>
            ) : (
              engagement.name
            )}
          </h3>
          <StatusPill
            className={cn("mt-2 h-auto max-w-full whitespace-normal text-left")}
            variant={PHASE_BADGE_VARIANT[phase]}
          >
            {getRegisterStatusLabel(need)}
          </StatusPill>
        </div>
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-4 @3xl/service-register:justify-end @3xl/service-register:gap-6",
          )}
        >
          <RecordFacts
            className={cn("shrink-0 @3xl/service-register:text-right")}
            columns={1}
            facts={[
              {
                label: "Estimate",
                value: uncosted ? (
                  "Needs estimate"
                ) : (
                  <span className={cn("font-semibold")}>
                    <NumericText>
                      {formatMoney(engagement.estimatedAmount, currency)}
                    </NumericText>
                  </span>
                ),
              },
            ]}
          />
          {sourceHref ? (
            <ActionButton
              className={cn(
                "min-h-11 max-w-full whitespace-normal text-center @3xl/service-register:min-h-8 @3xl/service-register:max-w-56",
              )}
              href={
                action.needsAction && action.packageSetup
                  ? (packageHref ?? sourceHref)
                  : sourceHref
              }
              icon={<Icon name="ArrowRight2" size={14} />}
              isRightIconVisible
              size="sm"
              type="button"
              variant={action.needsAction ? "primaryOutline" : "outline"}
            >
              {action.label}
            </ActionButton>
          ) : null}
        </div>
      </div>
      <DetailDisclosure
        key={revealMatchingDetails ? "matching-details" : "details"}
        accessibleLabel={`Service details for ${engagement.name}`}
        className={cn("mt-2")}
        defaultOpen={revealMatchingDetails}
        label="Service details"
        summary={
          <p
            className={cn(
              "m-0 flex flex-wrap items-center gap-2 text-xs text-foreground-muted",
              !target && "text-warning",
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn("shrink-0")}
              name="Calendar"
              size={14}
            />
            <span>
              {target ? (
                <>
                  Ready by <NumericText>{target}</NumericText>
                </>
              ) : (
                "Ready-by date not set"
              )}
            </span>
            <span>
              ·{" "}
              {phase === "AWAITING_APPROVAL"
                ? "Lead Planner decision"
                : `Coordinator: ${coordinatorLabel}`}
            </span>
          </p>
        }
      >
        <div className={cn("space-y-5 rounded-md bg-surface-subtle p-4")}>
          <div>
            <p className={cn("m-0 text-xs text-foreground-muted")}>
              Service brief
            </p>
            <p
              className={cn(
                "m-0 mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-foreground",
              )}
            >
              {engagement.brief || "No service brief recorded."}
            </p>
          </div>
          <RecordFacts
            facts={[
              { label: "Coordinator", value: coordinatorLabel },
              {
                label: "Event coverage",
                value: eventCoverageLabel(engagement.scheduleWindow),
              },
            ]}
          />
        </div>
      </DetailDisclosure>
    </article>
  );
}
