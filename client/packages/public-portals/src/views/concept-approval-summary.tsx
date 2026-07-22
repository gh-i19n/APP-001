const PRIORITY_TONE: Record<number, string> = {
  1: "bg-accent-tint text-accent-ink",
  2: "bg-accent-tint/70 text-accent-ink",
  3: "bg-rule text-ink-4",
  4: "bg-rule text-ink-5",
  5: "bg-rule/50 text-ink-5",
};

interface ConceptApprovalObjective {
  readonly text: string;
  readonly target: string | null;
  readonly priority: number;
}

interface ConceptApprovalBudgetEstimateShape {
  readonly currency: string | null;
  readonly givenBudget: number | null;
  readonly estimatedTotal: number | null;
  readonly variance: number | null;
  readonly variancePercent: number | null;
  readonly status: string | null;
  readonly overallConfidence: string | null;
  readonly factorsConsidered: readonly string[];
}

interface ConceptApprovalSnapshotShape {
  readonly eventName: string | null;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly venueName: string | null;
  readonly attendeeCount: number | null;
  readonly bigIdeaTheme: string | null;
  readonly bigIdeaTagline: string | null;
  readonly bigIdeaKeyMessage: string | null;
  readonly businessObjective: string | null;
  readonly objectives: readonly ConceptApprovalObjective[];
  readonly audience?: {
    readonly profile: string | null;
    readonly segments: readonly string[];
    readonly demographics: string | null;
    readonly language: string | null;
    readonly onsiteCount: number | null;
    readonly onlineCount: number | null;
    readonly totalReach: number | null;
  } | null;
  readonly successMeasures?: {
    readonly kpis: readonly string[];
    readonly successCriteria: string | null;
  } | null;
  readonly scopeInclusions: readonly string[];
  readonly scopeExclusions: readonly string[];
  readonly scopeDeliverables: readonly string[];
  readonly constraints?: readonly string[];
  readonly assumptions?: readonly {
    readonly assumption: string;
    readonly basis: string | null;
    readonly needsReview: boolean;
  }[];
  readonly openQuestionDecisions?: readonly {
    readonly id: string;
    readonly question: string;
    readonly status: string;
    readonly answerJson: string | null;
  }[];
  readonly budgetEstimate: ConceptApprovalBudgetEstimateShape | null;
}

function formatMoney(amount: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency ?? "GBP",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount}`;
  }
}

function formatEventLine(
  snapshot: ConceptApprovalSnapshotShape,
): string | null {
  const parts: string[] = [];
  if (snapshot.startDate) {
    const range =
      snapshot.endDate && snapshot.endDate !== snapshot.startDate
        ? `${snapshot.startDate} – ${snapshot.endDate}`
        : snapshot.startDate;
    parts.push(range);
  }
  if (snapshot.venueName) parts.push(snapshot.venueName);
  if (snapshot.attendeeCount) parts.push(`${snapshot.attendeeCount} attendees`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function ConceptApprovalSummary({ json }: { readonly json: string }) {
  let snapshot: ConceptApprovalSnapshotShape;
  try {
    snapshot = JSON.parse(json) as ConceptApprovalSnapshotShape;
  } catch {
    return null;
  }

  const eventLine = formatEventLine(snapshot);
  const hasBigIdea = Boolean(
    snapshot.bigIdeaTheme ||
    snapshot.bigIdeaTagline ||
    snapshot.bigIdeaKeyMessage,
  );
  const hasObjectives = snapshot.objectives && snapshot.objectives.length > 0;
  const hasScope =
    (snapshot.scopeInclusions && snapshot.scopeInclusions.length > 0) ||
    (snapshot.scopeExclusions && snapshot.scopeExclusions.length > 0) ||
    (snapshot.scopeDeliverables && snapshot.scopeDeliverables.length > 0);

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-ink-5">
        Event concept
      </p>

      {(snapshot.eventName || eventLine) && (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3">
          {snapshot.eventName ? (
            <p className="m-0 font-serif text-lg font-medium text-ink">
              {snapshot.eventName}
            </p>
          ) : null}
          {eventLine ? (
            <p className="m-0 mt-1 text-xs text-ink-4">{eventLine}</p>
          ) : null}
        </div>
      )}

      {hasBigIdea ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Big idea
          </p>
          {snapshot.bigIdeaTheme ? (
            <p className="m-0 mt-2 text-sm font-medium text-ink">
              {snapshot.bigIdeaTheme}
            </p>
          ) : null}
          {snapshot.bigIdeaTagline ? (
            <p className="m-0 mt-1 text-sm italic text-ink-3">
              {snapshot.bigIdeaTagline}
            </p>
          ) : null}
          {snapshot.bigIdeaKeyMessage ? (
            <p className="m-0 mt-2 text-xs leading-relaxed text-ink-4">
              {snapshot.bigIdeaKeyMessage}
            </p>
          ) : null}
          {!snapshot.bigIdeaTheme && snapshot.businessObjective ? (
            <p className="m-0 mt-2 text-xs leading-relaxed text-ink-4">
              {snapshot.businessObjective}
            </p>
          ) : null}
        </div>
      ) : null}

      {hasObjectives ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Planning objectives
          </p>
          <ul className="m-0 list-none space-y-1.5 p-0">
            {snapshot.objectives.map((objective, index) => (
              <li key={index} className="flex items-center gap-2.5">
                <span
                  className={`shrink-0 inline-flex items-center justify-center w-7 h-5 rounded-sm text-xs font-mono font-medium ${PRIORITY_TONE[objective.priority] ?? "bg-rule text-ink-5"}`}
                >
                  P{objective.priority}
                </span>
                <span className="flex-1 text-xs text-ink-2">
                  {objective.text}
                </span>
                {objective.target ? (
                  <span className="shrink-0 inline-flex items-center h-5 px-1.5 rounded-sm text-xs font-mono text-accent-ink bg-accent-tint">
                    {objective.target}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {snapshot.audience ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Audience
          </p>
          {snapshot.audience.profile ? (
            <p className="m-0 text-sm font-medium text-ink">
              {snapshot.audience.profile}
            </p>
          ) : null}
          {snapshot.audience.segments.length > 0 ? (
            <p className="m-0 mt-1 text-xs text-ink-4">
              {snapshot.audience.segments.join(" · ")}
            </p>
          ) : null}
          <p className="m-0 mt-2 text-xs text-ink-4">
            {[
              snapshot.audience.onsiteCount != null
                ? `${snapshot.audience.onsiteCount} onsite`
                : null,
              snapshot.audience.onlineCount != null
                ? `${snapshot.audience.onlineCount} online`
                : null,
              snapshot.audience.totalReach != null
                ? `${snapshot.audience.totalReach} total reach`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      ) : null}

      {snapshot.successMeasures &&
      (snapshot.successMeasures.kpis.length > 0 ||
        snapshot.successMeasures.successCriteria) ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Success measures
          </p>
          {snapshot.successMeasures.kpis.length > 0 ? (
            <ul className="m-0 list-disc space-y-1 pl-4 text-xs text-ink-2">
              {snapshot.successMeasures.kpis.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          {snapshot.successMeasures.successCriteria ? (
            <p className="m-0 mt-2 text-xs text-ink-4">
              {snapshot.successMeasures.successCriteria}
            </p>
          ) : null}
        </div>
      ) : null}

      {hasScope ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Scope
          </p>
          {snapshot.scopeInclusions.length > 0 ? (
            <div className="mb-2">
              <p className="m-0 text-xs font-medium text-ink-4">In scope</p>
              <ul className="m-0 mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-2">
                {snapshot.scopeInclusions.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {snapshot.scopeExclusions.length > 0 ? (
            <div className="mb-2">
              <p className="m-0 text-xs font-medium text-ink-4">Out of scope</p>
              <ul className="m-0 mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-2">
                {snapshot.scopeExclusions.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {snapshot.scopeDeliverables.length > 0 ? (
            <div>
              <p className="m-0 text-xs font-medium text-ink-4">Deliverables</p>
              <ul className="m-0 mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-2">
                {snapshot.scopeDeliverables.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {(snapshot.constraints?.length ?? 0) > 0 ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Constraints and controls
          </p>
          <ul className="m-0 list-disc space-y-1 pl-4 text-xs text-ink-2">
            {snapshot.constraints!.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {(snapshot.assumptions?.length ?? 0) > 0 ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Assumptions
          </p>
          <ul className="m-0 list-disc space-y-1 pl-4 text-xs text-ink-2">
            {snapshot.assumptions!.map((item) => (
              <li key={`${item.assumption}-${item.basis ?? ""}`}>
                {item.assumption}
                {item.basis ? ` — ${item.basis}` : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {(snapshot.openQuestionDecisions?.length ?? 0) > 0 ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Open-question decisions
          </p>
          <div className="space-y-2">
            {snapshot.openQuestionDecisions!.map((item) => (
              <div className="border-b border-rule pb-2 last:border-0 last:pb-0" key={item.id}>
                <p className="m-0 text-xs font-medium text-ink-2">
                  {item.question}
                </p>
                <p className="m-0 mt-1 text-xs text-ink-4">
                  {formatDecision(item.answerJson, item.status)}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {snapshot.budgetEstimate ? (
        <div className="rounded-xl border border-rule bg-eo-card px-4 py-3.5">
          <p className="m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Budget estimate
          </p>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            {snapshot.budgetEstimate.givenBudget != null ? (
              <span className="text-xs text-ink-4">
                Given:{" "}
                <span className="font-medium text-ink-2">
                  {formatMoney(
                    snapshot.budgetEstimate.givenBudget,
                    snapshot.budgetEstimate.currency,
                  )}
                </span>
              </span>
            ) : null}
            {snapshot.budgetEstimate.estimatedTotal != null ? (
              <span className="text-xs text-ink-4">
                Estimated:{" "}
                <span className="font-medium text-ink-2">
                  {formatMoney(
                    snapshot.budgetEstimate.estimatedTotal,
                    snapshot.budgetEstimate.currency,
                  )}
                </span>
              </span>
            ) : null}
            {snapshot.budgetEstimate.variance != null &&
            snapshot.budgetEstimate.variancePercent != null ? (
              <span className="text-xs text-ink-4">
                Variance:{" "}
                <span className="font-medium text-ink-2">
                  {formatMoney(
                    snapshot.budgetEstimate.variance,
                    snapshot.budgetEstimate.currency,
                  )}{" "}
                  ({snapshot.budgetEstimate.variancePercent > 0 ? "+" : ""}
                  {snapshot.budgetEstimate.variancePercent}%)
                </span>
              </span>
            ) : null}
          </div>
          {snapshot.budgetEstimate.factorsConsidered.length > 0 ? (
            <p className="m-0 mt-2 text-xs text-ink-5">
              Based on: {snapshot.budgetEstimate.factorsConsidered.join(" · ")}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function formatDecision(answerJson: string | null, status: string): string {
  if (!answerJson) return status.replaceAll("_", " ").toLowerCase();
  try {
    const value: unknown = JSON.parse(answerJson);
    if (typeof value === "string") return value;
    if (value && typeof value === "object") {
      return Object.values(value)
        .filter((item): item is string | number | boolean =>
          ["string", "number", "boolean"].includes(typeof item),
        )
        .join(" · ");
    }
  } catch {
    return answerJson;
  }
  return status.replaceAll("_", " ").toLowerCase();
}
