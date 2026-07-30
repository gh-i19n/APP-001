import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { WorkItemDto } from "../../types/collaboration";

interface ServiceWorkItemDetailProps {
  readonly eventId: string;
  readonly item: WorkItemDto;
  readonly updating?: boolean;
  readonly onCompleteTask: (item: WorkItemDto) => void;
}

/**
 * Detail panel for a "My Work" item that traces back to a service (either the
 * planner owns the whole service, or a specific task on it). Links out to
 * the full service workspace, and — for an incomplete service task — offers
 * a one-click "Mark complete" action right from the personal workspace.
 */
export function ServiceWorkItemDetail({
  eventId,
  item,
  updating = false,
  onCompleteTask,
}: ServiceWorkItemDetailProps) {
  const serviceId =
    item.itemType === "SERVICE_TASK" ? item.parentContextId : item.contextId;
  const workspaceHref = `/events/${eventId}/services/${serviceId}`;

  return (
    <section className="rounded-xl border border-rule bg-eo-card p-5">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">
        {item.itemType === "SERVICE_TASK"
          ? "Service task"
          : "Service ownership"}
      </p>
      <h2 className="mt-1 font-serif text-lg font-semibold text-ink">
        {item.title}
      </h2>
      {item.description ? (
        <p className="mt-3 text-sm leading-relaxed text-ink-4">
          {item.description}
        </p>
      ) : null}
      <div className="mt-5 flex flex-wrap gap-3 border-t border-rule pt-4">
        <MainButton
          variant="outline"
          href={workspaceHref}
          icon={<Icon name="ExternalLink" size={14} />}
          isLeftIconVisible
        >
          Open service workspace
        </MainButton>
        {item.itemType === "SERVICE_TASK" &&
        item.status !== "COMPLETED" &&
        item.status !== "CANCELLED" ? (
          <MainButton
            isDisabled={updating}
            onClick={() => onCompleteTask(item)}
            type="button"
            icon={<Icon name="Check" size={14} />}
            isLeftIconVisible
          >
            Mark complete
          </MainButton>
        ) : null}
      </div>
    </section>
  );
}
