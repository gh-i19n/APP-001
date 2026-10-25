"use client";

import type { ConceptApprovalSnapshot } from "@eventorch/api/contracts/approval";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import type { ReactNode } from "react";

interface PackageSectionProps {
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
  readonly className?: string;
}

/** Renders one readable chapter in the frozen Concept decision document. */
function PackageSection({
  title,
  description,
  children,
  className,
}: PackageSectionProps) {
  return (
    <section className={cn("min-w-0 border-t border-border pt-6", className)}>
      <h3 className={cn("m-0 text-base font-semibold text-foreground")}>
        {title}
      </h3>
      {description ? (
        <p
          className={cn(
            "m-0 mt-1 text-sm leading-relaxed text-foreground-muted",
          )}
        >
          {description}
        </p>
      ) : null}
      <div className={cn("mt-4")}>{children}</div>
    </section>
  );
}

/** Displays a labelled strategic fact without introducing another card. */
function PackageFact({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className={cn("min-w-0")}>
      <dt className={cn("text-xs font-semibold text-foreground-muted")}>
        {label}
      </dt>
      <dd className={cn("m-0 mt-1 text-sm leading-relaxed text-foreground")}>
        {value}
      </dd>
    </div>
  );
}

/** Renders a compact semantic list with consistent spacing and wrapping. */
function PackageList({ items }: { readonly items: readonly string[] }) {
  return (
    <ul className={cn("m-0 list-none space-y-2 p-0")}>
      {items.map((item) => (
        <li
          className={cn(
            "flex min-w-0 items-start gap-2.5 text-sm leading-relaxed text-foreground",
          )}
          key={item}
        >
          <Icon
            className={cn("mt-1 shrink-0 text-primary")}
            name="TickCircle"
            size={13}
          />
          <span className={cn("min-w-0 break-words")}>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Builds the concise date, venue, and attendance line under the event name. */
function formatEventLine(snapshot: ConceptApprovalSnapshot): string | null {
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

/** Formats approved authority while tolerating an unknown legacy currency. */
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

/** Turns a stored resolution payload into readable audit text. */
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

/**
 * Renders the frozen Concept snapshot as a review document rather than a grid
 * of dashboard cards. The client and internal reviewer see the same hierarchy:
 * direction first, measurable decisions second, then scope and controls.
 */
export function ConceptSummaryPreview({
  snapshot,
}: {
  readonly snapshot: ConceptApprovalSnapshot;
}) {
  const eventLine = formatEventLine(snapshot);
  const bigIdea = snapshot.bigIdea;
  const audience = snapshot.audience;
  const successMeasures = snapshot.successMeasures;
  const constraints = snapshot.constraints ?? [];
  const assumptions = snapshot.assumptions ?? [];
  const questionDecisions = snapshot.openQuestionDecisions ?? [];
  const commercial = snapshot.commercialGuardrail;
  const hasScope =
    snapshot.scopeInclusions.length > 0 ||
    snapshot.scopeExclusions.length > 0 ||
    snapshot.scopeDeliverables.length > 0;
  const hasStrategicFoundation = Boolean(
    bigIdea?.businessContext ||
    bigIdea?.strategicPriority ||
    bigIdea?.primaryAudience ||
    bigIdea?.strategicTension ||
    bigIdea?.audienceInsight ||
    bigIdea?.singleMindedProposition ||
    bigIdea?.rationale,
  );

  return (
    <article className={cn("mx-auto min-w-0 max-w-4xl space-y-8 pb-2")}>
      <header className={cn("rounded-2xl bg-surface-subtle p-5 sm:p-6")}>
        <p
          className={cn(
            "m-0 text-xs font-semibold uppercase tracking-widest text-primary",
          )}
        >
          Frozen Concept decision package
        </p>
        {snapshot.eventName ? (
          <h2
            className={cn(
              "m-0 mt-3 break-words font-serif text-2xl font-semibold leading-tight text-foreground sm:text-3xl",
            )}
          >
            {snapshot.eventName}
          </h2>
        ) : null}
        {eventLine ? (
          <p
            className={cn("m-0 mt-2 break-words text-sm text-foreground-muted")}
          >
            {eventLine}
          </p>
        ) : null}

        <div className={cn("mt-6 grid min-w-0 gap-6 lg:grid-cols-3")}>
          <div className={cn("min-w-0 lg:col-span-2")}>
            <p
              className={cn("m-0 text-xs font-semibold text-foreground-muted")}
            >
              Creative direction
            </p>
            <p
              className={cn(
                "m-0 mt-2 break-words text-xl font-semibold text-foreground",
              )}
            >
              {snapshot.bigIdeaTheme || "Concept direction"}
            </p>
            {snapshot.bigIdeaTagline ? (
              <p
                className={cn(
                  "m-0 mt-1 break-words text-base italic text-foreground-muted",
                )}
              >
                {snapshot.bigIdeaTagline}
              </p>
            ) : null}
            {snapshot.bigIdeaKeyMessage || snapshot.businessObjective ? (
              <p
                className={cn(
                  "m-0 mt-3 max-w-2xl break-words text-sm leading-relaxed text-foreground-muted",
                )}
              >
                {snapshot.bigIdeaKeyMessage || snapshot.businessObjective}
              </p>
            ) : null}
          </div>

          {commercial ? (
            <div
              className={cn(
                "min-w-0 rounded-xl bg-surface p-4 border border-border",
              )}
            >
              <p
                className={cn(
                  "m-0 text-xs font-semibold text-foreground-muted",
                )}
              >
                Commercial authority
              </p>
              <p className={cn("m-0 mt-3 text-xs text-foreground-muted")}>
                Approved ceiling
              </p>
              <p
                className={cn(
                  "m-0 mt-1 break-words text-xl font-semibold text-foreground",
                )}
              >
                {formatMoney(commercial.ceilingAmount, commercial.currency)}
              </p>
              {commercial.targetAmount != null ? (
                <p
                  className={cn(
                    "m-0 mt-2 break-words text-xs text-foreground-muted",
                  )}
                >
                  Working target:{" "}
                  {formatMoney(commercial.targetAmount, commercial.currency)}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {snapshot.objectives.length > 0 ? (
        <PackageSection
          description="The measurable outcomes this Concept is expected to deliver."
          title="Planning objectives"
        >
          <ol className={cn("m-0 list-none divide-y divide-border p-0")}>
            {snapshot.objectives.map((objective, index) => (
              <li
                className={cn(
                  "flex min-w-0 items-start gap-3 py-4 first:pt-0 last:pb-0",
                )}
                key={`${objective.priority}-${objective.text}-${index}`}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full bg-primary-subtle text-xs font-semibold text-primary",
                  )}
                >
                  P{objective.priority}
                </span>
                <div className={cn("min-w-0 flex-1")}>
                  <p
                    className={cn(
                      "m-0 break-words text-sm font-medium leading-relaxed text-foreground",
                    )}
                  >
                    {objective.text}
                  </p>
                  {objective.target ? (
                    <p
                      className={cn(
                        "m-0 mt-1.5 break-words text-xs font-medium leading-relaxed text-primary",
                      )}
                    >
                      Target · {objective.target}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </PackageSection>
      ) : null}

      {hasStrategicFoundation ? (
        <PackageSection title="Strategic foundation">
          <dl className={cn("m-0 grid min-w-0 gap-x-8 gap-y-5 md:grid-cols-2")}>
            <PackageFact
              label="Business context"
              value={bigIdea?.businessContext}
            />
            <PackageFact
              label="Strategic priority"
              value={bigIdea?.strategicPriority}
            />
            <PackageFact
              label="Primary audience"
              value={bigIdea?.primaryAudience}
            />
            <PackageFact
              label="Strategic tension"
              value={bigIdea?.strategicTension}
            />
            <PackageFact
              label="Audience insight"
              value={bigIdea?.audienceInsight}
            />
            <PackageFact
              label="Single-minded proposition"
              value={bigIdea?.singleMindedProposition}
            />
            <PackageFact label="Rationale" value={bigIdea?.rationale} />
          </dl>
        </PackageSection>
      ) : null}

      <div className={cn("grid min-w-0 gap-8 lg:grid-cols-2")}>
        {audience ? (
          <PackageSection title="Audience">
            <PackageFact label="Profile" value={audience.profile} />
            {audience.segments.length > 0 ? (
              <div className={cn("mt-4")}>
                <PackageFact
                  label="Segments"
                  value={audience.segments.join(" · ")}
                />
              </div>
            ) : null}
            <dl className={cn("m-0 mt-5 grid grid-cols-3 gap-3")}>
              <PackageFact
                label="On-site"
                value={
                  audience.onsiteCount != null
                    ? String(audience.onsiteCount)
                    : null
                }
              />
              <PackageFact
                label="Online"
                value={
                  audience.onlineCount != null
                    ? String(audience.onlineCount)
                    : null
                }
              />
              <PackageFact
                label="Total reach"
                value={
                  audience.totalReach != null
                    ? String(audience.totalReach)
                    : null
                }
              />
            </dl>
          </PackageSection>
        ) : null}

        {successMeasures &&
        (successMeasures.kpis.length > 0 || successMeasures.successCriteria) ? (
          <PackageSection title="Success measures">
            {successMeasures.kpis.length > 0 ? (
              <PackageList items={successMeasures.kpis} />
            ) : null}
            {successMeasures.successCriteria ? (
              <p
                className={cn(
                  "m-0 mt-4 break-words text-sm leading-relaxed text-foreground-muted",
                )}
              >
                {successMeasures.successCriteria}
              </p>
            ) : null}
          </PackageSection>
        ) : null}
      </div>

      {bigIdea?.experiencePrinciples &&
      bigIdea.experiencePrinciples.length > 0 ? (
        <PackageSection title="Experience principles">
          <div className={cn("grid min-w-0 gap-5 md:grid-cols-2")}>
            {bigIdea.experiencePrinciples.map((principle) => (
              <div className={cn("min-w-0")} key={principle.title}>
                <p
                  className={cn(
                    "m-0 break-words text-sm font-semibold text-foreground",
                  )}
                >
                  {principle.title}
                </p>
                {principle.description ? (
                  <p
                    className={cn(
                      "m-0 mt-1 break-words text-sm leading-relaxed text-foreground-muted",
                    )}
                  >
                    {principle.description}
                  </p>
                ) : null}
                {principle.planningImplication ? (
                  <p
                    className={cn(
                      "m-0 mt-2 break-words text-xs leading-relaxed text-primary",
                    )}
                  >
                    Planning implication · {principle.planningImplication}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </PackageSection>
      ) : null}

      {hasScope ? (
        <PackageSection title="Scope commitment">
          <div className={cn("grid min-w-0 gap-7 lg:grid-cols-3")}>
            {snapshot.scopeInclusions.length > 0 ? (
              <div className={cn("min-w-0")}>
                <p
                  className={cn(
                    "m-0 mb-3 text-xs font-semibold text-foreground-muted",
                  )}
                >
                  In scope
                </p>
                <PackageList items={snapshot.scopeInclusions} />
              </div>
            ) : null}
            {snapshot.scopeExclusions.length > 0 ? (
              <div className={cn("min-w-0")}>
                <p
                  className={cn(
                    "m-0 mb-3 text-xs font-semibold text-foreground-muted",
                  )}
                >
                  Out of scope
                </p>
                <PackageList items={snapshot.scopeExclusions} />
              </div>
            ) : null}
            {snapshot.scopeDeliverables.length > 0 ? (
              <div className={cn("min-w-0")}>
                <p
                  className={cn(
                    "m-0 mb-3 text-xs font-semibold text-foreground-muted",
                  )}
                >
                  Deliverables
                </p>
                <PackageList items={snapshot.scopeDeliverables} />
              </div>
            ) : null}
          </div>
        </PackageSection>
      ) : null}

      <div className={cn("grid min-w-0 gap-8 lg:grid-cols-2")}>
        {constraints.length > 0 ? (
          <PackageSection title="Constraints and controls">
            <PackageList items={constraints} />
          </PackageSection>
        ) : null}
        {assumptions.length > 0 ? (
          <PackageSection title="Planning assumptions">
            <div className={cn("space-y-4")}>
              {assumptions.map((item) => (
                <div
                  className={cn("min-w-0")}
                  key={`${item.assumption}-${item.basis ?? ""}`}
                >
                  <p
                    className={cn(
                      "m-0 break-words text-sm font-medium text-foreground",
                    )}
                  >
                    {item.assumption}
                  </p>
                  {item.basis ? (
                    <p
                      className={cn(
                        "m-0 mt-1 break-words text-xs leading-relaxed text-foreground-muted",
                      )}
                    >
                      Basis · {item.basis}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </PackageSection>
        ) : null}
      </div>

      {questionDecisions.length > 0 ? (
        <PackageSection
          description="Clarifications incorporated into the approved planning baseline."
          title="Resolved contradictions"
        >
          <div className={cn("divide-y divide-border")}>
            {questionDecisions.map((item) => (
              <div
                className={cn("min-w-0 py-4 first:pt-0 last:pb-0")}
                key={item.id}
              >
                <p
                  className={cn(
                    "m-0 break-words text-sm font-medium leading-relaxed text-foreground",
                  )}
                >
                  {item.question}
                </p>
                <p
                  className={cn(
                    "m-0 mt-1.5 break-words text-sm leading-relaxed text-foreground-muted",
                  )}
                >
                  {formatDecision(item.answerJson, item.status)}
                </p>
              </div>
            ))}
          </div>
        </PackageSection>
      ) : null}

      {commercial?.assumptions ? (
        <PackageSection title="Commercial assumptions">
          <p
            className={cn(
              "m-0 break-words text-sm leading-relaxed text-foreground-muted",
            )}
          >
            {commercial.assumptions}
          </p>
        </PackageSection>
      ) : null}
    </article>
  );
}

/** Parses a persisted frozen snapshot before rendering the shared document. */
export function ConceptSummaryPreviewFromJson({
  json,
}: {
  readonly json: string;
}) {
  let snapshot: ConceptApprovalSnapshot;
  try {
    snapshot = JSON.parse(json) as ConceptApprovalSnapshot;
  } catch {
    return null;
  }
  return <ConceptSummaryPreview snapshot={snapshot} />;
}
