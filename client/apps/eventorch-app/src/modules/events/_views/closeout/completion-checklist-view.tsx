"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Progress } from "@eventorch/ui/components/progress";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCloseoutChecklist } from "../../hooks/use-planner-event";
import { DesignShell } from "../dashboards/shared/design-shell";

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
      <div className="animate-[eo-fade-in_180ms_ease-out]">
        <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
          <h1 className="m-0 mb-1.5 font-serif text-3xl font-normal tracking-tight text-ink">
            Completion Checklist
          </h1>
          <p className="max-w-2xl text-sm text-ink-4">
            Everything that must be true before this event can be closed.
          </p>
        </div>
        <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
          {checklist.isLoading ? (
            <div className="rounded-xl border border-rule bg-eo-card p-6 text-sm text-ink-4">
              Evaluating completion…
            </div>
          ) : checklist.isError ? (
            <div className="rounded-xl border border-rule bg-eo-card p-6 text-sm text-risk">
              Unable to load the checklist. Refresh to retry.
            </div>
          ) : (
            <>
              <div className="mb-6 rounded-xl border border-rule bg-eo-card p-5">
                <div className="mb-2 flex items-baseline justify-between">
                  <p className="m-0 text-sm font-semibold text-ink">
                    {completed === total
                      ? "Ready to close"
                      : `${completed} of ${total} complete`}
                  </p>
                  <span className="font-mono text-xs text-ink-5">
                    {total > 0 ? Math.round((completed / total) * 100) : 0}%
                  </span>
                </div>
                <Progress value={total > 0 ? (completed / total) * 100 : 0} />
              </div>
              <ul className="m-0 grid list-none gap-2.5 p-0">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link
                      className="flex items-start gap-3 rounded-lg border border-rule bg-eo-card px-4 py-3 transition-colors hover:bg-paper-2"
                      href={item.route ?? "#"}
                    >
                      <span
                        aria-hidden
                        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                          item.complete
                            ? "bg-ok text-paper"
                            : "border border-rule-2 text-transparent"
                        }`}
                      >
                        <Icon name="Check" size={11} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm font-semibold ${
                            item.complete
                              ? "text-ink-4 line-through"
                              : "text-ink"
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.detail ? (
                          <span className="mt-0.5 block text-xs leading-relaxed text-ink-4">
                            {item.detail}
                          </span>
                        ) : null}
                      </span>
                      {!item.complete ? (
                        <Icon
                          className="mt-1 shrink-0 text-ink-5"
                          name="ChevronRight"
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
      </div>
    </DesignShell>
  );
}
