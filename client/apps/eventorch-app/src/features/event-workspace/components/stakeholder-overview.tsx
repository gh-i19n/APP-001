import { EventActionGuard } from "@/features/event-workspace/components/event-permission-guard";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
import { cn, formatInitials } from "@eventorch/ui/lib/utils";
import { MemberAvatar } from "@eventorch/ui/components/member-avatar";
import {
  ContentPanel,
  ContentPanelBody,
} from "@eventorch/ui/components/content-panel";

interface StakeholderOverviewProperties {
  readonly eventId?: string;
  readonly client?: string | null;
  readonly clientAvatarUrl?: string | null;
  readonly leadPlanner?: string | null;
  readonly leadPlannerAvatarUrl?: string | null;
  readonly createdBy?: string | null;
  readonly createdByAvatarUrl?: string | null;
  readonly planningDeadline?: string | null;
  readonly onEditLeadPlanner?: () => void;
}

/** Shows event ownership and opens planner assignment from its card. */
export function StakeholderOverview({
  eventId,
  client,
  clientAvatarUrl,
  leadPlanner,
  leadPlannerAvatarUrl,
  createdBy,
  createdByAvatarUrl,
  planningDeadline,
  onEditLeadPlanner,
}: StakeholderOverviewProperties) {
  const stakeholders = [
    {
      key: "client" as const,
      label: "Organization",
      value: client ?? "Not added",
      missing: !client,
      avatarUrl: clientAvatarUrl,
    },
    {
      key: "leadPlanner" as const,
      label: "Lead planner",
      value: leadPlanner ?? "Not assigned",
      missing: !leadPlanner,
      avatarUrl: leadPlannerAvatarUrl,
    },
    {
      key: "createdBy" as const,
      label: "Created by",
      value: createdBy ?? "Not available",
      missing: !createdBy,
      avatarUrl: createdByAvatarUrl,
    },
  ];
  const missingCount = stakeholders.filter(
    (stakeholder) => stakeholder.missing,
  ).length;
  return (
    <section aria-label="Event ownership">
      <div className={cn("grid gap-x-8 gap-y-5 sm:grid-cols-3")}>
        {stakeholders.map((stakeholder) => (
          <div className={cn("min-w-0")} key={stakeholder.key}>
            {stakeholder.key === "leadPlanner" && onEditLeadPlanner ? (
              <EventActionGuard
                action="EDIT_CONCEPT"
                eventId={eventId}
                fallback={
                  <StakeholderCard
                    label={stakeholder.label}
                    value={stakeholder.value}
                    missing={stakeholder.missing}
                    avatarUrl={stakeholder.avatarUrl}
                  />
                }
                loadingFallback={
                  <StakeholderCard
                    label={stakeholder.label}
                    value={stakeholder.value}
                    missing={stakeholder.missing}
                    avatarUrl={stakeholder.avatarUrl}
                  />
                }
              >
                <ActionButton
                  ariaLabel={`${stakeholder.missing ? "Assign" : "Change"} lead planner. ${stakeholder.value}`}
                  className="group h-auto w-full cursor-pointer justify-start whitespace-normal rounded-lg p-0 text-left hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={onEditLeadPlanner}
                  type="button"
                  variant="ghost"
                >
                  <StakeholderCard
                    label={stakeholder.label}
                    value={stakeholder.value}
                    missing={stakeholder.missing}
                    avatarUrl={stakeholder.avatarUrl}
                    action={stakeholder.missing ? "Assign" : "Change"}
                  />
                </ActionButton>
              </EventActionGuard>
            ) : (
              <StakeholderCard
                label={stakeholder.label}
                value={stakeholder.value}
                missing={stakeholder.missing}
                avatarUrl={stakeholder.avatarUrl}
              />
            )}
          </div>
        ))}
        {planningDeadline ? (
          <p className="-mt-2 mb-0 flex items-center gap-1.5 text-xs text-foreground-muted sm:col-start-3 sm:justify-self-end">
            <Icon name="Calendar" size={13} />
            <span>Planning deadline · {planningDeadline}</span>
          </p>
        ) : null}
      </div>
      {missingCount > 0 ? (
        <InlineNotice className="mt-4" tone="warning">
          <InlineNoticeDescription>
            {`${missingCount} ${missingCount === 1 ? "role is" : "roles are"} unassigned — assign an owner so responsibility is clear.`}
          </InlineNoticeDescription>
        </InlineNotice>
      ) : null}
    </section>
  );
}

function StakeholderCard({
  label,
  value,
  missing,
  avatarUrl,
  action,
}: {
  readonly label: string;
  readonly value: string;
  readonly missing: boolean;
  readonly avatarUrl?: string | null;
  readonly action?: "Assign" | "Change";
}) {
  return (
    <ContentPanel
      className={cn(
        "min-w-0 w-full",
        action && "transition-colors group-hover:bg-surface-hover",
      )}
    >
      <ContentPanelBody>
        <div
          className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2")}
        >
          <MemberAvatar
            className="size-9 shrink-0"
            decorative
            fallbackClassName={cn(
              "border border-border bg-surface text-xs font-medium text-foreground-muted",
              missing && "text-foreground-muted/60",
            )}
            initials={missing ? "—" : formatInitials(value)}
            name={value}
            src={avatarUrl}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-foreground-muted">{label}</p>
            <p
              className={cn(
                "mt-1 truncate text-sm font-medium",
                missing ? "text-warning" : "text-foreground",
              )}
              title={value}
            >
              {value}
            </p>
          </div>
          {action ? (
            <span
              className="ml-auto inline-flex size-8 shrink-0 items-center justify-center text-foreground"
              aria-hidden="true"
            >
              <Icon name={missing ? "Add" : "Edit"} size={14} />
            </span>
          ) : null}
        </div>
      </ContentPanelBody>
    </ContentPanel>
  );
}
