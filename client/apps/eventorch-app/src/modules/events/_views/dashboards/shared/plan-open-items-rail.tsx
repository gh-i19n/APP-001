"use client";

import { useParams } from "next/navigation";
import { BigIdeaSidebarCard } from "../../planning/big-idea-section";
import { ClarificationQuestionsPanel } from "../../planning/clarification-questions-panel";
import type { EventorchData } from "./design-types";

function MiniCalendar() {
  const today = new Date();
  const month = today.toLocaleString("en-US", { month: "short" });
  const day = today.getDate();
  const dayName = today.toLocaleString("en-US", { weekday: "long" });

  return (
    <div className="overflow-hidden rounded-lg border border-rule bg-eo-card">
      <div className="bg-accent py-2.5 text-center text-paper">
        <div className="text-xs font-semibold uppercase tracking-widest">
          {month}
        </div>
        <div className="mt-1 font-serif text-4xl font-medium leading-none">
          {day}
        </div>
      </div>
      <div className="py-2 text-center">
        <div className="text-xs font-medium text-ink-4">{dayName}</div>
      </div>
    </div>
  );
}

function ResolvedClarificationQuestions() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  if (!eventId) return null;

  return (
    <ClarificationQuestionsPanel
      emptyMessage="Resolved clarification questions will appear here."
      eventId={eventId}
      resolvedOnly
      showHeader
    />
  );
}

export function PlanOpenItemsRail({
  data,
  collapsed = false,
}: {
  readonly data: EventorchData;
  readonly collapsed?: boolean;
}) {
  return (
    <aside
      aria-hidden={collapsed}
      className={`hide-scrollbar order-2 border-t border-rule bg-paper p-4 pb-8 sm:p-6 xl:sticky xl:top-24 xl:order-none xl:max-h-screen xl:overflow-y-auto xl:border-r xl:border-t-0 xl:p-7 xl:pb-10 ${
        collapsed
          ? "!overflow-hidden !p-0 !border-0 !min-w-0 xl:!overflow-y-hidden xl:!p-0 xl:!pb-0 xl:!border-r-0"
          : ""
      }`}
    >
      <div style={collapsed ? { minWidth: 391 } : undefined}>
        <section className="mb-5">
          <MiniCalendar />
          <div className="mt-2 rounded-lg border border-rule bg-eo-card py-1.5 text-center font-mono text-xs tabular-nums text-ink-4">
            {data.event.daysToGo !== null
              ? `${data.event.daysToGo} days to go`
              : (data.event.dates?.split(" - ")[0] ?? "Dates pending")}
          </div>
        </section>

        <section className="mb-5">
          <BigIdeaSidebarCard />
        </section>

        <section>
          <h2 className="mb-3.5 text-xs font-medium uppercase tracking-widest text-ink-4">
            Clarification questions
          </h2>
          <ResolvedClarificationQuestions />
        </section>
      </div>
    </aside>
  );
}
