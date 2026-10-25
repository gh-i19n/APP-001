"use client";

import {
  UnderstandingFieldList,
  hasValue,
} from "@eventorch/event-documents/components/understanding-field-list";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { Badge } from "@eventorch/ui/primitives/badge";

interface StakeholdersUnderstandingViewProperties {
  /**
   * Stakeholders arrive from the extractor as untyped bags rather than a fixed
   * schema, so this view reads the fields it knows how to feature and hands
   * everything else to the generic field list instead of dropping it.
   */
  readonly stakeholders: readonly Record<string, unknown>[];
}

/**
 * Field keys promoted into the card header. They are pulled out of the detail
 * grid so the header can carry the stakeholder's identity while the body keeps
 * only the supporting narrative (involvement, notes, and any unexpected keys).
 */
const ROLE_KEYS = ["role", "name", "title", "stakeholderRole"] as const;
const ORGANISATION_KEYS = [
  "organisation",
  "organization",
  "company",
  "org",
] as const;
const DECISION_MAKER_KEYS = ["isDecisionMaker", "decisionMaker"] as const;

/**
 * Returns the first key in `keys` that holds usable content, letting the view
 * tolerate the naming drift between extractor versions (role vs. name,
 * organisation vs. organization) without a hardcoded assumption.
 */
function firstPresentKey(
  stakeholder: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  return keys.find((key) => hasValue(stakeholder[key])) ?? null;
}

/** Reads a promoted header field as a display string, if it is one. */
function headerText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/**
 * Matches a stakeholder's free-text role to a registry icon. Roles arrive
 * from the extractor as prose ("Executive Sponsor", "Broadcast and
 * Production"), so keyword rules beat an exact map — first match wins, with
 * the people-first rules ordered before the domain ones ("Global Events
 * Lead" is a person, not an event).
 */
const ROLE_ICON_RULES: readonly (readonly [RegExp, AnyIconName])[] = [
  [/legal|security|risk|privacy|compliance/i, "Shield"],
  [/engineer|product|technical|developer/i, "Setting2"],
  [/broadcast|production|rehearsal|show|stage/i, "Monitor"],
  [/market|demand|campaign|brand/i, "TrendUp"],
  [/sales|partner|pipeline|account/i, "Profile2User"],
  [/sponsor|executive|lead|director|chief|owner/i, "User"],
  [/finance|budget|money|procurement/i, "Wallet"],
  [/event|operation|logistic|venue/i, "Briefcase"],
];

function roleIcon(role: string | null): AnyIconName {
  if (!role) return "User";
  return ROLE_ICON_RULES.find(([pattern]) => pattern.test(role))?.[1] ?? "User";
}

/**
 * Interprets the decision-maker flag. The extractor may emit a real boolean or
 * a string ("Yes"/"true"), so both are normalised here rather than rendering a
 * raw "Yes" cell that reads as just another attribute.
 */
function isDecisionMaker(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "yes" || normalized === "true";
  }
  return false;
}

/** Groups each stakeholder's identity and involvement in a compact list. */
export function StakeholdersUnderstandingView({
  stakeholders,
}: StakeholdersUnderstandingViewProperties) {
  const entries = stakeholders.filter((stakeholder) => hasValue(stakeholder));

  if (entries.length === 0) {
    return (
      <p className="text-sm text-foreground-muted">
        Not captured in the brief.
      </p>
    );
  }

  return (
    <ul className="m-0 grid gap-3 p-0 sm:grid-cols-2">
      {entries.map((stakeholder, index) => {
        const roleKey = firstPresentKey(stakeholder, ROLE_KEYS);
        const organisationKey = firstPresentKey(stakeholder, ORGANISATION_KEYS);
        const decisionMakerKey = firstPresentKey(
          stakeholder,
          DECISION_MAKER_KEYS,
        );

        const role = roleKey ? headerText(stakeholder[roleKey]) : null;
        const decides = decisionMakerKey
          ? isDecisionMaker(stakeholder[decisionMakerKey])
          : false;

        // Whatever the header didn't promote still belongs in the body, so
        // unexpected extractor fields stay visible instead of disappearing.
        // The organisation is deliberately never shown: every stakeholder on
        // this board shares one host, so repeating it under each title is
        // noise — but its key stays promoted so it doesn't leak into the
        // detail list either.
        const promotedKeys = new Set(
          [role ? roleKey : null, organisationKey, decisionMakerKey].filter(
            (key): key is string => key !== null,
          ),
        );
        const detail = Object.fromEntries(
          Object.entries(stakeholder).filter(([key]) => !promotedKeys.has(key)),
        );
        // The involvement narrative is the tile's body copy, so it renders
        // unlabeled beneath the title — stamping "Involvement" above it would
        // compete with the role for attention. Anything else stays labeled
        // through the generic list.
        const involvementKey = Object.keys(detail).find(
          (key) => key.toLowerCase() === "involvement",
        );
        const involvement =
          involvementKey != null ? headerText(detail[involvementKey]) : null;
        const restDetail = Object.fromEntries(
          Object.entries(detail).filter(
            ([key]) => key !== involvementKey || involvement == null,
          ),
        );
        const hasRestDetail = Object.values(restDetail).some(hasValue);

        return (
          <li
            className="rounded-lg border border-border bg-surface p-4"
            key={`${role ?? "stakeholder"}-${index}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="m-0 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Icon
                    aria-hidden
                    className="shrink-0 text-foreground-muted"
                    name={roleIcon(role)}
                    size={14}
                  />
                  {role ?? `Stakeholder ${index + 1}`}
                </p>
              </div>
              {decides ? (
                <Badge className="gap-1.5 px-3" variant="primary">
                  <Icon name="TickCircle" size={12} />
                  Decision maker
                </Badge>
              ) : null}
            </div>
            {involvement ? (
              <p className="m-0 mt-3 text-[13px] leading-relaxed text-foreground-muted">
                {involvement}
              </p>
            ) : null}
            {hasRestDetail ? (
              <div className="mt-3 [&_dd]:text-[13px] [&_dd]:text-foreground-muted">
                <UnderstandingFieldList layout="stacked" value={restDetail} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
