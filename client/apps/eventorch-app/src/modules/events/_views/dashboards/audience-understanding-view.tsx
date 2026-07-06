"use client";

import { Badge } from "@eventorch/ui/components/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import type { AudienceUnderstanding } from "../../types/corporate-planning";
import { UnderstandingFieldList } from "./understanding-field-list";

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

function summaryItems(audience: AudienceUnderstanding) {
  return [
    {
      label: "In-person attendees",
      value: formatCount(audience.expectedAttendance),
    },
    {
      label: "Onsite planning count",
      value: formatCount(audience.onsitePlanningCount),
    },
    {
      label: "Online audience",
      value: formatCount(audience.onlinePlanningCount),
    },
    {
      label: "Total reach",
      value: formatCount(audience.totalReach),
    },
  ];
}

export function AudienceUnderstandingView({
  audience,
}: AudienceUnderstandingViewProperties) {
  if (!audience) {
    return <p className="text-sm text-ink-4">Not captured in the brief.</p>;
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
    <div className="space-y-4">
      {audience.audienceProfile ? (
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-widest text-ink-4">
            Audience profile
          </p>
          <p className="m-0 text-sm leading-relaxed text-ink">
            {audience.audienceProfile}
          </p>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {summaryItems(audience).map((item) => (
          <div className="border-b border-rule pb-2" key={item.label}>
            <p className="m-0 text-xs text-ink-4">{item.label}</p>
            <p className="m-0 text-base font-medium text-ink">{item.value}</p>
          </div>
        ))}
      </div>

      <Table
        className="text-sm"
        containerClassName="rounded-md border border-rule"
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
              <TableCell className="whitespace-normal font-medium text-ink">
                {item.label ?? "Audience segment"}
              </TableCell>
              <TableCell>{formatCount(item.count)}</TableCell>
              <TableCell>
                <Badge variant="secondary">{modeLabel(item.mode)}</Badge>
              </TableCell>
              <TableCell className="whitespace-normal text-ink-4">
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
          <p className="mb-2 text-xs font-medium uppercase tracking-widest text-ink-4">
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
    </div>
  );
}
