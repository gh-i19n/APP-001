import Link from "next/link";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { WorkItemDto } from "../../types/collaboration";

interface ServiceWorkItemDetailProps {
  readonly eventId: string;
  readonly item: WorkItemDto;
  readonly updating?: boolean;
  readonly onCompleteTask: (item: WorkItemDto) => void;
}

export function ServiceWorkItemDetail({
  eventId,
  item,
  updating = false,
  onCompleteTask,
}: ServiceWorkItemDetailProps) {
  const serviceId =
    item.itemType === "SERVICE_TASK" ? item.parentContextId : item.contextId;
  const workspaceHref = `/events/${eventId}/planning/services/${serviceId}/workspace`;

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
        <Button asChild variant="outline">
          <Link href={workspaceHref}>
            <Icon name="ExternalLink" size={14} />
            Open service workspace
          </Link>
        </Button>
        {item.itemType === "SERVICE_TASK" &&
        item.status !== "COMPLETED" &&
        item.status !== "CANCELLED" ? (
          <Button
            disabled={updating}
            onClick={() => onCompleteTask(item)}
            type="button"
          >
            <Icon name="Check" size={14} />
            Mark complete
          </Button>
        ) : null}
      </div>
    </section>
  );
}
