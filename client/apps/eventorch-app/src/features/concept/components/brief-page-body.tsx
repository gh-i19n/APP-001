"use client";

import { BriefSourceVersionRow } from "@/features/concept/components/brief-source-version-row";
import type { BriefDocumentVersion } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { cn } from "@eventorch/ui/lib/utils";
import type { ReactNode } from "react";

interface BriefPageBodyProps {
  readonly eventId: string | undefined;
  readonly versions: readonly BriefDocumentVersion[];
  readonly headerAction?: ReactNode;
}

/** Shows uploaded source briefs, newest first. */
export function BriefPageBody({
  eventId,
  versions,
  headerAction,
}: BriefPageBodyProps) {
  const orderedVersions = [...versions].sort(
    (left, right) => right.versionNumber - left.versionNumber,
  );

  return (
    <section className={cn("pb-8 sm:pb-10")}>
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-x-4 gap-y-2",
        )}
      >
        <h2 className={cn("m-0 text-lg font-semibold text-foreground")}>
          Source briefs
        </h2>
        {headerAction}
      </div>
      <div className={cn("max-w-2xl")}>
        <p className={cn("mt-1 text-sm text-foreground-muted")}>
          The original brief and any updates you’ve added.
        </p>
      </div>

      {orderedVersions.length > 0 ? (
        <div className={cn("mt-7 space-y-2")}>
          {orderedVersions.map((version, index) => (
            <BriefSourceVersionRow
              current={index === 0}
              eventId={eventId}
              key={version.id}
              version={version}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          className="mt-8 bg-surface-subtle border border-border"
          icon={<Icon name="DocumentText" />}
          title="No source brief yet"
          description="Upload or paste the client brief to generate the planning baseline."
        />
      )}
    </section>
  );
}
