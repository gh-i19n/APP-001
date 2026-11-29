"use client";

import {
  useAuthorizationAudit,
  useEventAuthorization,
} from "@/features/event-workspace/hooks/use-planner-event";
import { Icon } from "@eventorch/icons";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";

interface AuthorizationAuditPanelProps {
  readonly eventId: string;
}

/** Shows recent authorization decisions to event governance members. */
export function AuthorizationAuditPanel({
  eventId,
}: AuthorizationAuditPanelProps) {
  const authorization = useEventAuthorization(eventId);
  const audit = useAuthorizationAudit(eventId);
  const canReview =
    authorization.data?.myPermissions.includes("MANAGE_TEAM") ?? false;

  if (!canReview) return null;

  return (
    <ContentPanel className="mt-6 border border-border bg-surface">
      <ContentPanelHeader className="border-b border-border">
        <ContentPanelTitle className="text-lg text-foreground">
          Authorization activity
        </ContentPanelTitle>
        <p className="text-sm text-foreground-muted">
          Recent access decisions for this event.
        </p>
      </ContentPanelHeader>
      <ContentPanelBody className="p-0">
        {audit.isLoading ? (
          <p className="p-4 text-sm text-foreground-muted">
            Loading authorization activity…
          </p>
        ) : null}
        {audit.isError ? (
          <p className="p-4 text-sm text-danger">
            Authorization activity could not be loaded.
          </p>
        ) : null}
        {!audit.isLoading && !audit.isError && audit.data?.length === 0 ? (
          <EmptyState
            icon={<Icon name="Shield" size={20} />}
            title="No authorization decisions yet"
            description="Access grants, role changes and permission checks will be recorded here as the team collaborates on this event."
          />
        ) : null}
        <div className="divide-y divide-rule">
          {audit.data?.slice(0, 12).map((item) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              key={item.id}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {item.action.replaceAll("_", " ")}
                </p>
                <p className="text-xs text-foreground-muted">
                  {item.role?.replaceAll("_", " ") ?? "No event role"} ·{" "}
                  {item.reason?.replaceAll("_", " ") ?? "Policy evaluation"}
                </p>
              </div>
              <StatusPill
                variant={item.decision === "ALLOW" ? "success" : "danger"}
              >
                {item.decision}
              </StatusPill>
            </div>
          ))}
        </div>
      </ContentPanelBody>
    </ContentPanel>
  );
}
