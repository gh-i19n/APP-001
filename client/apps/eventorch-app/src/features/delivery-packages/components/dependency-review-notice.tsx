"use client";

import type { CoordinationDependencySuggestionSet } from "@eventorch/api/contracts/coordination-commercial";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import {
  DisclosureGroup,
  DisclosureItem,
  DisclosureTrigger,
  DisclosureContent,
} from "@eventorch/ui/components/disclosure-group";
import {
  dependencyExclusionLabels,
  dependencyReviewState,
} from "../utilities/dependency-review-state";

export function DependencyReviewNotice({
  review,
  actions,
  className,
  compact = false,
}: {
  readonly review: CoordinationDependencySuggestionSet | null;
  readonly actions?: React.ReactNode;
  readonly className?: string;
  readonly compact?: boolean;
}) {
  const state = dependencyReviewState(review);
  const details = review?.diagnostics;
  return (
    <div className={className}>
      <InlineNotice title={state.title} tone={state.tone} actions={actions}>
        <div className="flex flex-col gap-3">
          <p className="m-0">{state.message}</p>
          {!compact && details ? (
            <DisclosureGroup type="single" collapsible>
              <DisclosureItem value="review-details" className="border-0">
                <DisclosureTrigger className="py-1 text-xs">
                  Review details
                </DisclosureTrigger>
                <DisclosureContent className="pb-0 pt-2">
                  <div className="flex flex-col gap-3 text-xs">
                    <p className="m-0">
                      {details.attempts}{" "}
                      {details.attempts === 1 ? "review" : "reviews"} ·{" "}
                      {details.proposedCount} candidates ·{" "}
                      {details.acceptedCount} proposals kept for review (
                      {details.packageCount} package, {details.serviceCount}{" "}
                      service).
                    </p>
                    {details.inferredCount > 0 ? (
                      <p className="m-0">
                        {details.inferredCount} proposals are inferred
                        coordination relationships. They do not assert that work
                        must wait.
                      </p>
                    ) : null}
                    {details.downgradedCount > 0 ? (
                      <p className="m-0">
                        Some proposed prerequisites were kept as coordination
                        links because mandatory ordering was not established.
                      </p>
                    ) : null}
                    {Object.entries(details.excluded).length ? (
                      <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
                        {Object.entries(details.excluded).map(
                          ([reason, count]) => (
                            <li key={reason}>
                              {dependencyExclusionLabels[reason] ??
                                "Other candidates excluded"}
                              : {count}
                            </li>
                          ),
                        )}
                      </ul>
                    ) : null}
                    {details.summaries?.map((summary, index) => (
                      <p className="m-0" key={`summary-${index}`}>
                        {summary}
                      </p>
                    ))}
                    {details.missingInformation.length ? (
                      <div className="flex flex-col gap-2">
                        <p className="m-0 font-medium">
                          Review notes to confirm
                        </p>
                        <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
                          {details.missingInformation.map((note, index) => (
                            <li key={`${index}-${note}`}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {details.followUpFailed ? (
                      <p className="m-0">
                        The follow-up review was unavailable. Any valid
                        proposals from the first review are preserved.
                      </p>
                    ) : null}
                  </div>
                </DisclosureContent>
              </DisclosureItem>
            </DisclosureGroup>
          ) : null}
        </div>
      </InlineNotice>
    </div>
  );
}
