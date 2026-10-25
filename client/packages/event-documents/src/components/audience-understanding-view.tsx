"use client";

import type { AudienceUnderstanding } from "@eventorch/api/contracts/corporate-planning";
import { UnderstandingFieldList } from "@eventorch/event-documents/components/understanding-field-list";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/primitives/badge";
import { Card, CardContent } from "@eventorch/ui/primitives/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/primitives/table";

interface AudienceUnderstandingViewProperties {
  readonly audience: AudienceUnderstanding | null;
}

const numberFormatter = new Intl.NumberFormat("en");

function formatCount(value: number | null | undefined) {
  return value != null ? numberFormatter.format(value) : "Not captured";
}

function modeLabel(mode: string | null | undefined) {
  if (!mode) return "Onsite";
  return mode
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
}

/**
 * The three headline counts, each flagged with whether the brief actually
 * captured it. `unset` drives the muted styling on the tiles — an uncaptured
 * figure is information a planner needs, so it stays visible rather than
 * being hidden or silently rendered as a real zero.
 */
function summaryItems(audience: AudienceUnderstanding) {
  return [
    {
      label: "On-site attendees",
      value: formatCount(audience.onsitePlanningCount),
      unset: audience.onsitePlanningCount == null,
      icon: "People",
    },
    {
      label: "Online audience",
      value: formatCount(audience.onlinePlanningCount),
      unset: audience.onlinePlanningCount == null,
      icon: "Monitor",
    },
    {
      label: "Total reach",
      value: formatCount(audience.totalReach),
      unset: audience.totalReach == null,
      icon: "Globe",
    },
  ] satisfies readonly {
    label: string;
    value: string;
    unset: boolean;
    icon: AnyIconName;
  }[];
}

export function AudienceUnderstandingView({
  audience,
}: AudienceUnderstandingViewProperties) {
  if (!audience) {
    return (
      <p className="text-sm text-foreground-muted">
        Not captured in the brief.
      </p>
    );
  }

  const breakdown = audience.breakdown ?? [];

  if (breakdown.length === 0) {
    return (
      <UnderstandingFieldList
        value={audience as unknown as Record<string, unknown>}
      />
    );
  }

  return (
    /*
      Wrapped in the shared Card like every other UOB section view, so the
      document's card surface is defined in one place rather than re-derived
      per section.
    */
    <Card className="gap-0 py-0">
      <CardContent className="space-y-4 px-5 py-5">
        {audience.audienceProfile ? (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Icon
                aria-hidden
                className="shrink-0 text-foreground-muted"
                name="Profile2User"
                size={13}
              />
              Audience profile
            </p>
            <p className="m-0 text-[13px] leading-relaxed text-foreground-muted">
              {audience.audienceProfile}
            </p>
          </div>
        ) : null}

        {/*
        The three headline counts are the section's key figures, so they read
        as stat tiles rather than underlined rows. A three-column grid also
        stops the third count orphaning on its own line the way a two-column
        layout left it. Uncaptured figures stay visible but muted — a planner
        needs to see which number is missing, not just the ones that are known.
      */}
        <dl className="grid gap-4 rounded-lg bg-surface-subtle p-4 sm:grid-cols-3">
          {summaryItems(audience).map((item) => (
            <div key={item.label}>
              <dt className="m-0 flex items-center gap-1.5 text-xs text-foreground-muted">
                <Icon
                  aria-hidden
                  className="shrink-0"
                  name={item.icon}
                  size={13}
                />
                {item.label}
              </dt>
              <dd
                className={cn(
                  // Indented past the label icon (13px + 6px gap) so the
                  // value shares the label's text edge.
                  "m-0 mt-0.5 pl-[19px] font-medium tabular-nums",
                  item.unset ? "text-foreground-muted" : "text-foreground",
                )}
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        <Table
          className="text-sm"
          containerClassName="rounded-md border border-border"
        >
          <TableHeader>
            <TableRow>
              <TableHead>Segment</TableHead>
              <TableHead>Count</TableHead>
              <TableHead>Mode</TableHead>
              <TableHead>Used for</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {breakdown.map((item, index) => (
              <TableRow key={`${item.label ?? "segment"}-${index}`}>
                <TableCell className="whitespace-normal text-[13px] font-normal text-foreground-muted">
                  {item.label ?? "Audience segment"}
                </TableCell>
                <TableCell className="tabular-nums text-[13px] text-foreground-muted">
                  {formatCount(item.count)}
                </TableCell>
                {/*
                Outlined rather than solid: mode is a quiet categorical label,
                and a filled badge made it the loudest thing in the row —
                pulling attention away from the counts the table exists to
                communicate.
              */}
                <TableCell>
                  <Badge className="px-3" variant="primary">
                    {modeLabel(item.mode)}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-normal text-[13px] text-foreground-muted">
                  {item.planningUses.length > 0
                    ? item.planningUses.join(", ")
                    : "General planning"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {audience.audienceSegments.length > 0 ? (
          <div>
            <p className="mb-2 text-xs font-medium text-foreground-muted">
              Audience segments
            </p>
            <div className="flex flex-wrap gap-2">
              {audience.audienceSegments.map((segment) => (
                <Badge key={segment} variant="outline">
                  {segment}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
