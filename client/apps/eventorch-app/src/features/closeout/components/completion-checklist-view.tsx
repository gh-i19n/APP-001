"use client";

import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { useCloseoutChecklist } from "@/features/event-workspace/hooks/use-planner-event";
import { Icon } from "@eventorch/icons";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { Progress } from "@eventorch/ui/primitives/progress";
import Link from "next/link";
import { useParams } from "next/navigation";

/**
 * Closeout's Completion Checklist: the derived conditions that must be true
 * before the event can be closed, each linking to the surface where it is
 * satisfied.
 */
export function CompletionChecklistView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const checklist = useCloseoutChecklist(eventId);
  const items = checklist.data?.items ?? [];
  const completed = checklist.data?.completedCount ?? 0;
  const total = checklist.data?.totalCount ?? 0;

  return (
    <DesignShell active="closeout">
      <PageContainer
        as="section"
        className="animate-[eo-fade-in_180ms_ease-out] pb-10 pt-6 lg:pb-14 lg:pt-8"
      >
        <div className="border-b border-border pb-6 pt-2 lg:pb-6 lg:pt-0">
          <PageHeader
            eyebrow="Closeout · Checklist"
            title="Completion Checklist"
            description="Everything that must be true before this event can be closed."
          />
        </div>
        <div className="pt-5 lg:pt-6">
          {checklist.isLoading ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-foreground-muted">
              Evaluating completion…
            </div>
          ) : checklist.isError ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-danger">
              Unable to load the checklist. Refresh to retry.
            </div>
          ) : (
            <>
              <div className="mb-6 rounded-xl border border-border bg-surface p-5">
                <div className="mb-2 flex items-baseline justify-between">
                  <p className="m-0 text-sm font-semibold text-foreground">
                    {completed === total
                      ? "Ready to close"
                      : `${completed} of ${total} complete`}
                  </p>
                  <span className="font-mono text-xs text-foreground-muted">
                    {total > 0 ? Math.round((completed / total) * 100) : 0}%
                  </span>
                </div>
                <Progress value={total > 0 ? (completed / total) * 100 : 0} />
              </div>
              <ul className="m-0 grid list-none gap-2.5 p-0">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link
                      className="flex items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3 transition-colors hover:bg-surface-subtle"
                      href={item.route ?? "#"}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                          item.complete
                            ? "bg-success text-surface"
                            : "border border-border text-transparent",
                        )}
                      >
                        <Icon name="TickCircle" size={11} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block text-sm font-semibold",
                            item.complete
                              ? "text-foreground-muted line-through"
                              : "text-foreground",
                          )}
                        >
                          {item.label}
                        </span>
                        {item.detail ? (
                          <span className="mt-0.5 block text-xs leading-relaxed text-foreground-muted">
                            {item.detail}
                          </span>
                        ) : null}
                      </span>
                      {!item.complete ? (
                        <Icon
                          className="mt-1 shrink-0 text-foreground-muted"
                          name="ArrowRight2"
                          size={14}
                        />
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </PageContainer>
    </DesignShell>
  );
}
