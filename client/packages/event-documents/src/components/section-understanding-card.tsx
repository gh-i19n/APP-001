"use client";

import {
  UnderstandingFieldList,
  hasValue,
} from "@eventorch/event-documents/components/understanding-field-list";
import {
  dietaryAccommodationDisplay,
  dietaryDetailsNeedClarification,
} from "@eventorch/event-documents/utilities/dietary-accommodation";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn, formatNumber } from "@eventorch/ui/lib/utils";
import { formatDateRange } from "@eventorch/ui/lib/utils/date-time";
import { Badge } from "@eventorch/ui/primitives/badge";
import { Card, CardContent } from "@eventorch/ui/primitives/card";

interface SectionUnderstandingCardProperties {
  /**
   * One extracted section, typed loosely on the frontend even though the
   * extractor's shape per section is fixed. Fields are sorted into three
   * presentations by their runtime type rather than by a hardcoded key list,
   * so a new field added upstream still renders sensibly without a code change
   * here.
   */
  readonly value: Record<string, unknown>;
}

/**
 * Turns an extracted field key into a human-readable label, matching the
 * generic field list's derivation so labels stay consistent across the
 * document (`requiresStage` → "Requires stage").
 */
function fieldLabel(key: string): string {
  const labels: Record<string, string> = {
    inclusions: "Included in the work",
    exclusions: "Outside the work",
    dietaryAccommodation: "Dietary needs",
  };
  if (labels[key]) return labels[key];
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
}

/**
 * Strips the requirement verb from a checklist label so the items read as a
 * list of things ("Stage", "Sound system") under a single "Requirements"
 * heading, rather than repeating "Requires…" on every row.
 */
function requirementLabel(key: string): string {
  const label = fieldLabel(key);
  const stripped = label.replace(/^(Requires|Has|Is|Prefers)\s+/i, "");
  return stripped === label
    ? label
    : stripped.replace(/^./, (character) => character.toUpperCase());
}

/*
 * Dates and numeric strings are excluded from the narrative bucket so they fall
 * through to the shared field list, which owns the application's date and
 * number formatting — otherwise a captured date would render as the raw
 * `2027-01-15` instead of "Jan 15, 2027".
 */
const ISO_DATE_LIKE_PATTERN = /^\d{4}-\d{2}-\d{2}/;
const NUMERIC_PATTERN = /^-?\d+(\.\d+)?$/;

/**
 * Character count below which a narrative value is treated as a glanceable
 * fact (grid-paired) rather than prose (full width).
 *
 * Set to a full line rather than a few words. Real extracted values divide
 * cleanly either side of this: single-line facts top out around 70 characters
 * (a format description, a street address), while genuine prose — technical
 * notes, success criteria — starts past 100. At the previous 40 a value like
 * "One-day in-person conference with selected sessions livestreamed" fell out
 * of the grid and rendered full-width, visibly breaking the row it belonged in.
 */
const SHORT_VALUE_LENGTH = 80;

/**
 * The only list fields whose order carries meaning — a programme runs in
 * sequence, so "session 4" is a real position a planner can refer to.
 * Everything else (speakers, spaces, inclusions, assets) is an unordered set
 * where a number would imply a ranking that does not exist.
 */
const ORDERED_LIST_KEYS = new Set(["sessions", "agenda", "meals"]);

/**
 * TEMPORARY: list blocks hidden until they earn their place in the document.
 * "Branding Assets" duplicates what the requirements checklist already says
 * the event needs, without saying who supplies what — so for now it is
 * suppressed here rather than shown as a bare inventory. Remove the key to
 * restore it.
 */
const HIDDEN_LIST_KEYS = new Set(["brandingassets"]);

function listKey(key: string): string {
  return key.toLowerCase().replaceAll("_", "");
}

/**
 * Names the checklist after the verb its keys actually share, so the heading
 * says something. A section whose booleans are all `requiresX` reads
 * "Required", all `hasX` reads "Provided" — and a mixed set falls back to the
 * neutral "Included". A flat "Requirements" heading under a section already
 * titled "…requirements" tells the reader nothing.
 */
function requirementsLabel(keys: readonly string[]): string {
  const prefixes = new Set(
    keys.map((key) =>
      /^(requires|has|is|prefers)/i.exec(key)?.[1]?.toLowerCase(),
    ),
  );
  if (prefixes.size !== 1) return "Included";
  const [prefix] = [...prefixes];
  if (prefix === "requires") return "Required for the event";
  if (prefix === "has") return "Provided";
  // `isX` describes the section's own state (isConfirmed, isInclusiveOfVat)
  // rather than something supplied, so it reads as "Status", not "Provided".
  if (prefix === "is") return "Status";
  if (prefix === "prefers") return "Preferences";
  return "Included";
}

/**
 * Matches a generic fact key to a registry icon. Keys arrive from the
 * extractor as camelCase field names, so keyword rules beat an exact map.
 * Returns null when nothing fits — a missing icon beats a wrong one.
 */
const FACT_ICON_RULES: readonly (readonly [RegExp, AnyIconName])[] = [
  [/timezone|zone/i, "Globe"],
  [/duration|time|hour|minute|start|end|deadline/i, "Clock"],
  [/date|day/i, "Calendar"],
  [/location|venue|address|room|space|city|country/i, "Location"],
  [/budget|cost|price|amount|total|fee/i, "Wallet"],
  [/attendee|audience|count|capacity|guest|people/i, "People"],
];

function factIcon(key: string): AnyIconName | null {
  return FACT_ICON_RULES.find(([pattern]) => pattern.test(key))?.[1] ?? null;
}

/**
 * Matches a list block's key to a registry icon. People-groupings (speakers,
 * partners, panels) read as a group icon; everything else keeps the neutral
 * container.
 */
const LIST_ICON_RULES: readonly (readonly [RegExp, AnyIconName])[] = [
  [/speaker|people|attendee|partner|guest|panelist|performer/i, "Profile2User"],
];

/**
 * Matches a list item's text to a registry icon. Channel-style inventories
 * (Email, LinkedIn, YouTube…) read as bare nouns, so each well gets the
 * glyph that names it. Returns null when nothing fits.
 */
const LIST_ITEM_ICON_RULES: readonly (readonly [RegExp, AnyIconName])[] = [
  [/website|landing|portal|platform/i, "Globe"],
  [/email|newsletter|mail/i, "MailOpen"],
  [/youtube/i, "Youtube"],
  [/linkedin/i, "Linkedin"],
  [/video|film|webinar|stream/i, "Play"],
  [
    /social|twitter|facebook|instagram|tiktok|communit|forum|advocate/i,
    "Profile2User",
  ],
  [/partner|sponsor|co-marketing|affiliate/i, "Buildings"],
  [/marketplace|store/i, "Wallet"],
  [/watch party|regional|meetup|roadshow/i, "Location"],
  [/media|press|news|publication|analyst|briefing/i, "DocumentText"],
  [/invit|rsvp/i, "Send2"],
  [/event|campaign|abm/i, "TrendUp"],
];

function listItemIcon(item: string): AnyIconName | null {
  return (
    LIST_ITEM_ICON_RULES.find(([pattern]) => pattern.test(item))?.[1] ?? null
  );
}

function listIcon(key: string): AnyIconName {
  return (
    LIST_ICON_RULES.find(([pattern]) => pattern.test(key))?.[1] ?? "Folder"
  );
}

/** True for strings that represent a date or number rather than prose. */
function isFormattableString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return (
    trimmed !== "" &&
    (ISO_DATE_LIKE_PATTERN.test(trimmed) || NUMERIC_PATTERN.test(trimmed))
  );
}

/**
 * Renders a scalar with the application's shared date and number rules, so a
 * capacity reads "1,200" and a date "Jan 15, 2027" rather than raw values.
 */
function formatScalarValue(value: unknown): string {
  if (typeof value === "number") return formatNumber(value);
  const trimmed = String(value).trim();
  if (ISO_DATE_LIKE_PATTERN.test(trimmed)) {
    const isoDate = trimmed.slice(0, 10);
    return formatDateRange(isoDate, isoDate);
  }
  const numeric = Number(trimmed);
  return Number.isFinite(numeric) ? formatNumber(numeric) : trimmed;
}

/** Narrative fields read as prose across the available width. */
function isNarrative(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return (
    trimmed !== "" &&
    !ISO_DATE_LIKE_PATTERN.test(trimmed) &&
    !NUMERIC_PATTERN.test(trimmed)
  );
}

/** Finds short text lists while preserving their source order. */
function stringList(value: unknown): readonly string[] | null {
  if (!Array.isArray(value)) return null;
  const entries = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item !== "");
  return entries.length === value.length && entries.length > 0 ? entries : null;
}

/**
 * A yes/no requirement rendered as a checklist row rather than the word "Yes".
 * Met requirements carry an accent check; unmet ones stay muted with a dash, so
 * a planner can scan what the event needs without reading every label.
 */
function RequirementRow({
  label,
  met,
  negativeLabel,
}: {
  readonly label: string;
  readonly met: boolean;
  readonly negativeLabel: string;
}) {
  return (
    <li className="flex items-center gap-2.5">
      <Icon
        className={cn(
          "shrink-0",
          met ? "text-success" : "text-foreground-muted",
        )}
        name={met ? "TickCircle" : "RecordCircle"}
        size={14}
      />
      <span
        className={cn(
          "min-w-0 text-[13px] leading-relaxed",
          met
            ? "font-semibold text-foreground"
            : "font-normal text-foreground-muted",
        )}
      >
        {label}
      </span>
      {!met ? (
        <Badge className="shrink-0" variant="warning">
          {negativeLabel}
        </Badge>
      ) : null}
    </li>
  );
}

/**
 * The default reading presentation for an extracted brief section.
 *
 * Most sections share one shape — a handful of yes/no requirements plus a
 * notes field and the odd list — and the generic ruled field list rendered all
 * of it identically: every boolean became a label row and the bare word "Yes",
 * which is the weakest possible presentation for what is really a checklist.
 * Fields are grouped by meaning: booleans become a requirements checklist,
 * string arrays become lists, and narrative text keeps the full reading width.
 *
 * It is deliberately generic rather than one component per section — the
 * bespoke views (identity, objectives, stakeholders, audience) exist because
 * those sections have genuinely distinct semantics; everything else is served
 * better by one consistent presentation.
 */
export function SectionUnderstandingCard({
  value,
}: SectionUnderstandingCardProperties) {
  const displayValue = Object.hasOwn(value, "dietaryAccommodation")
    ? {
        ...value,
        dietaryAccommodation: dietaryAccommodationDisplay(
          value.dietaryAccommodation,
        ),
      }
    : value;
  const entries = Object.entries(displayValue).filter(
    ([key, fieldValue]) =>
      hasValue(fieldValue) && !HIDDEN_LIST_KEYS.has(listKey(key)),
  );

  if (entries.length === 0) {
    return (
      <p className="text-sm text-foreground-muted">
        Not captured in the brief.
      </p>
    );
  }

  // Keep both true and false requirements visible so the planner can review
  // what is included as well as what is not.
  const requirements = Object.entries(displayValue).filter(
    ([, fieldValue]) => typeof fieldValue === "boolean",
  );
  const chips = entries.filter(([, fieldValue]) => stringList(fieldValue));
  const narratives = entries.filter(([, fieldValue]) =>
    isNarrative(fieldValue),
  );

  /*
   * Scalars — numbers, dates, numeric strings — are facts too. They were
   * previously excluded because `facts` drew only from the string narratives,
   * so a value like `capacity: 1200` fell through to the leftover bucket and
   * rendered full-width beneath the grid, visibly breaking the row it belonged
   * in. They are formatted here so the grid still shows "1,200" and
   * "Jan 15, 2027" rather than raw values.
   */
  const scalars: [string, string][] = entries
    .filter(
      ([key, fieldValue]) =>
        !ORDERED_LIST_KEYS.has(key) &&
        (typeof fieldValue === "number" || isFormattableString(fieldValue)),
    )
    .map(([key, fieldValue]) => [key, formatScalarValue(fieldValue)]);

  /*
   * Narrative fields split by length: a short value is a glanceable fact that
   * pairs well in a grid, while anything longer is prose that needs the full
   * reading width.
   */
  const facts: [string, string][] = [
    ...narratives
      .filter(
        ([, fieldValue]) => (fieldValue as string).length <= SHORT_VALUE_LENGTH,
      )
      .map(
        ([key, fieldValue]) => [key, fieldValue as string] as [string, string],
      ),
    ...scalars,
  ];
  const prose = narratives.filter(
    ([, fieldValue]) => (fieldValue as string).length > SHORT_VALUE_LENGTH,
  );

  // Every key rendered above, so the leftover bucket below never repeats one.
  // Scalars belong here too: omitting them rendered a value like `capacity`
  // twice — once in the fact grid and again full-width underneath it.
  const handled = new Set([
    ...requirements.map(([key]) => key),
    ...chips.map(([key]) => key),
    ...narratives.map(([key]) => key),
    ...scalars.map(([key]) => key),
  ]);
  const remaining = Object.fromEntries(
    entries.filter(([key]) => !handled.has(key)),
  );
  const hasRemaining = Object.values(remaining).some(hasValue);

  return (
    <Card className="gap-0 py-0">
      <CardContent className="space-y-6 px-5 py-5">
        {requirements.length > 0 ? (
          <div>
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Icon
                aria-hidden
                className="shrink-0 text-foreground-muted"
                name="TaskSquare"
                size={13}
              />
              {requirementsLabel(requirements.map(([key]) => key))}
            </p>
            <div className="rounded-md bg-surface-subtle p-4">
              {(
                [
                  requirements.filter(([, fieldValue]) => fieldValue === true),
                  requirements.filter(([, fieldValue]) => fieldValue !== true),
                ] as const
              ).map(
                (group, groupIndex) =>
                  group.length > 0 && (
                    <ul
                      className="m-0 grid gap-x-2 gap-y-2.5 p-0 first:mt-0 mt-4 sm:grid-cols-2 lg:grid-cols-3"
                      key={groupIndex}
                    >
                      {group.map(([key, fieldValue]) => (
                        <RequirementRow
                          key={key}
                          label={requirementLabel(key)}
                          met={fieldValue === true}
                          negativeLabel={
                            key.startsWith("requires")
                              ? "Not required"
                              : key.startsWith("has")
                                ? "Not provided"
                                : "No"
                          }
                        />
                      ))}
                    </ul>
                  ),
              )}
            </div>
          </div>
        ) : null}

        {chips.map(([key, fieldValue]) => {
          const items = stringList(fieldValue) ?? [];
          const ordered = ORDERED_LIST_KEYS.has(key);
          const ListTag = ordered ? "ol" : "ul";
          return (
            <div key={key}>
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Icon
                  aria-hidden
                  className="shrink-0 text-foreground-muted"
                  name={listIcon(key)}
                  size={13}
                />
                {fieldLabel(key)} ({items.length})
              </p>
              <ListTag className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
                {items.map((item, index) => {
                  const itemIcon = !ordered ? listItemIcon(item) : null;
                  return (
                    <li
                      className="flex min-w-0 gap-2 text-[13px] leading-relaxed text-foreground-muted rounded-md bg-surface-subtle px-3 py-2"
                      key={`${item}-${index}`}
                    >
                      {ordered ? (
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground-muted">
                          {String(index + 1)}
                        </span>
                      ) : null}
                      {itemIcon ? (
                        <Icon
                          aria-hidden
                          className="mt-[2px] shrink-0"
                          name={itemIcon}
                          size={13}
                        />
                      ) : null}
                      <span className="min-w-0">{item}</span>
                    </li>
                  );
                })}
              </ListTag>
            </div>
          );
        })}

        {facts.length > 0 ? (
          <dl className="grid gap-2 sm:grid-cols-2">
            {facts.map(([key, fieldValue]) => {
              const needsClarification =
                key === "dietaryAccommodation" &&
                dietaryDetailsNeedClarification(value.dietaryAccommodation);
              const icon = needsClarification ? "Warning2" : factIcon(key);
              return (
                <div
                  className={cn(
                    "rounded-md px-3 py-2",
                    needsClarification
                      ? "bg-warning-subtle"
                      : "bg-surface-subtle",
                  )}
                  key={key}
                >
                  <dt
                    className={cn(
                      "mb-0.5 flex items-center gap-1.5 text-xs",
                      needsClarification
                        ? "text-warning"
                        : "text-foreground-muted",
                    )}
                  >
                    {icon ? (
                      <Icon
                        aria-hidden
                        className="shrink-0"
                        name={icon}
                        size={13}
                      />
                    ) : null}
                    {fieldLabel(key)}
                  </dt>
                  <dd
                    className={cn(
                      // Indented past the label icon (13px + 6px gap) so the
                      // value shares the label's text edge.
                      icon && "pl-[19px]",
                      "m-0 text-[13px] leading-relaxed",
                      needsClarification ? "text-warning" : "text-foreground",
                    )}
                  >
                    {fieldValue}
                  </dd>
                  {needsClarification ? (
                    <p className="mb-0 mt-1 text-xs text-foreground-muted">
                      Check the brief or confirm dietary needs with the client.
                    </p>
                  ) : null}
                </div>
              );
            })}
          </dl>
        ) : null}

        {prose.map(([key, fieldValue]) =>
          key.toLowerCase() === "format" ? (
            // The event format (hybrid, in-person, virtual) drives downstream
            // planning decisions, so it gets a notice treatment instead of
            // blending in with the other narrative fields.
            <InlineNotice
              icon={<Icon name="Info" size={14} />}
              key={key}
              title={fieldLabel(key)}
              tone="info"
            >
              <p className="m-0 text-[13px] leading-relaxed">
                {fieldValue as string}
              </p>
            </InlineNotice>
          ) : (
            <div key={key}>
              <p className="mb-1 text-xs text-foreground-muted">
                {fieldLabel(key)}
              </p>
              <p className="m-0 text-[13px] leading-relaxed text-foreground-muted">
                {fieldValue as string}
              </p>
            </div>
          ),
        )}

        {hasRemaining ? (
          <UnderstandingFieldList layout="stacked" value={remaining} />
        ) : null}
      </CardContent>
    </Card>
  );
}
