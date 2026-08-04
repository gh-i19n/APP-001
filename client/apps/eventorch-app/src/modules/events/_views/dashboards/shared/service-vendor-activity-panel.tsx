"use client";

import { Badge } from "@eventorch/ui/components/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { ServiceCoordinationActivityDto } from "../../../types/collaboration";

interface ServiceVendorActivityPanelProps {
  readonly activity: readonly ServiceCoordinationActivityDto[];
}

export function ServiceVendorActivityPanel({
  activity,
}: ServiceVendorActivityPanelProps) {
  return (
    <article className="rounded-lg border border-border bg-surface p-4 lg:col-span-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-foreground-muted">
            Recent vendor activity
          </p>
          <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
            Proposal and invitation updates attached to this service.
          </p>
        </div>
        <Badge variant="outline">
          {activity.length} update{activity.length === 1 ? "" : "s"}
        </Badge>
      </div>

      {activity.length > 0 ? (
        <ol className="mt-4 divide-y divide-rule">
          {activity.map((entry) => (
            <li className="flex gap-3 py-3 first:pt-0 last:pb-0" key={entry.id}>
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary">
                <Icon name={iconFor(entry.activityType)} size={13} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{entry.summary}</p>
                <p className="mt-1 text-xs text-foreground-muted">
                  {labelFor(entry.activityType)}
                  {" · "}
                  {new Intl.DateTimeFormat(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(entry.createdAt))}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        /* Compact form: this sits inside an already-bordered activity card. */
        <Empty className="mt-4 p-0 md:p-0">
          <EmptyHeader className="gap-0">
            <EmptyDescription className="text-xs">
              Vendor responses and proposal actions will appear here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </article>
  );
}

function labelFor(activityType: string): string {
  if (activityType.startsWith("PROPOSAL_")) return "Proposal";
  if (activityType.startsWith("PROVIDER_INVITATION_")) return "Invitation";
  if (activityType.startsWith("PROVIDER_ASSIGNMENT_")) return "Assignment";
  return activityType.replaceAll("_", " ").toLowerCase();
}

function iconFor(activityType: string): Parameters<typeof Icon>[0]["name"] {
  if (
    activityType.endsWith("_ACCEPTED") ||
    activityType.endsWith("_APPROVED")
  ) {
    return "CheckCircle";
  }
  if (
    activityType.endsWith("_DECLINED") ||
    activityType.endsWith("_REJECTED") ||
    activityType.endsWith("_WITHDRAWN")
  ) {
    return "XCircle";
  }
  if (activityType.endsWith("_SENT") || activityType.endsWith("_SUBMITTED")) {
    return "Send";
  }
  return "Clock";
}
