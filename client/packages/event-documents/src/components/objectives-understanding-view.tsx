"use client";

import {
  UnderstandingFieldList,
  hasValue,
} from "@eventorch/event-documents/components/understanding-field-list";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
} from "@eventorch/ui/components/content-panel";

interface ObjectivesUnderstandingViewProperties {
  /**
   * Typed loosely as a bag on the frontend, though the extractor's shape is
   * fixed (primaryObjective, secondaryObjectives, kpis, successCriteria). The
   * known keys are read out explicitly and anything unexpected still renders
   * via the generic field list, so a schema change can't silently hide content.
   */
  readonly objectives: Record<string, unknown> | null;
}

/** Keys this view lays out itself; everything else falls through to the list. */
const PRIMARY_KEY = "primaryObjective";
const SECONDARY_KEY = "secondaryObjectives";
const KPIS_KEY = "kpis";
const SUCCESS_KEY = "successCriteria";
const HANDLED_KEYS = new Set([
  PRIMARY_KEY,
  SECONDARY_KEY,
  KPIS_KEY,
  SUCCESS_KEY,
]);

/** Reads a narrative field, treating blank strings as absent. */
function narrative(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** Reads a list field, dropping empty entries the extractor sometimes emits. */
function list(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

/**
 * A labelled block inside the objectives card. Kept local because it only
 * makes sense in this section's rhythm — a small caps label over its content.
 */
function ObjectiveBlock({
  children,
  className,
  icon,
  label,
}: {
  readonly children: React.ReactNode;
  readonly className?: string;
  readonly icon: AnyIconName;
  readonly label: string;
}) {
  return (
    <div className={cn(className)}>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
        <Icon
          aria-hidden
          className="shrink-0 text-foreground-muted"
          name={icon}
          size={13}
        />
        {label}
      </p>
      {children}
    </div>
  );
}

/**
 * Presents the event's purpose as a card: the primary objective leads as the
 * headline statement, with supporting objectives, measurable KPIs and success
 * criteria grouped beneath it.
 *
 * This replaces the generic ruled field list for this section. That list gave
 * the KPIs no visual identity — six measurable targets rendered as six
 * undifferentiated lines of prose, indistinguishable from the narrative above
 * them. Numbering them makes it obvious they are a countable set of targets.
 */
export function ObjectivesUnderstandingView({
  objectives,
}: ObjectivesUnderstandingViewProperties) {
  if (!objectives || !hasValue(objectives)) {
    return (
      <p className="text-sm text-foreground-muted">
        Not captured in the brief.
      </p>
    );
  }

  const primary = narrative(objectives[PRIMARY_KEY]);
  const success = narrative(objectives[SUCCESS_KEY]);
  const secondary = list(objectives[SECONDARY_KEY]);
  const kpis = list(objectives[KPIS_KEY]);

  // Anything the extractor emits outside the known shape still gets rendered.
  const extra = Object.fromEntries(
    Object.entries(objectives).filter(([key]) => !HANDLED_KEYS.has(key)),
  );
  const hasExtra = Object.values(extra).some(hasValue);

  return (
    <ContentPanel className="gap-0 overflow-hidden py-0">
      <ContentPanelHeader className="flex! flex-col gap-1 px-5 pb-1 pt-5">
        <p className="m-0 flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Icon
            aria-hidden
            className="shrink-0 text-foreground-muted"
            name="ClipboardText"
            size={13}
          />
          Primary objective
        </p>
        <p className="m-0 text-[13px] leading-relaxed text-foreground-muted">
          {primary ?? "Not captured in the brief."}
        </p>
      </ContentPanelHeader>

      <ContentPanelBody className="space-y-6 px-5 pb-5 pt-5">
        {secondary.length > 0 ? (
          <ObjectiveBlock icon="Diagram" label="Supporting objectives">
            <ul className="m-0 list-none space-y-2 p-0">
              {secondary.map((objective) => (
                <li
                  className="flex gap-2.5 text-[13px] leading-relaxed text-foreground-muted"
                  key={objective}
                >
                  <span
                    aria-hidden
                    className="mt-[9px] size-1 shrink-0 rounded-full bg-border-strong"
                  />
                  <span>{objective}</span>
                </li>
              ))}
            </ul>
          </ObjectiveBlock>
        ) : null}

        {kpis.length > 0 ? (
          <ObjectiveBlock icon="TrendUp" label={`KPIs (${kpis.length})`}>
            <ul className="m-0 grid list-none gap-x-6 gap-y-2.5 p-0 sm:grid-cols-2">
              {kpis.map((kpi) => (
                <li
                  className="rounded-md bg-surface-subtle px-3 py-2 text-[13px] leading-relaxed text-foreground-muted"
                  key={kpi}
                >
                  {kpi}
                </li>
              ))}
            </ul>
          </ObjectiveBlock>
        ) : null}

        {success ? (
          <ObjectiveBlock icon="TickCircle" label="Success criteria">
            <p className="m-0 rounded-md bg-surface-subtle px-3 py-2 text-[13px] leading-relaxed text-foreground-muted">
              {success}
            </p>
          </ObjectiveBlock>
        ) : null}

        {hasExtra ? <UnderstandingFieldList value={extra} /> : null}
      </ContentPanelBody>
    </ContentPanel>
  );
}
