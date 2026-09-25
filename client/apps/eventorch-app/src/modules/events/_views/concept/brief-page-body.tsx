"use client";

import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import type { BriefDocumentVersion } from "../../types/corporate-planning";
import { BriefSourceVersionRow } from "./brief-source-version-row";

interface BriefPageBodyProps {
  readonly eventId: string | undefined;
  readonly versions: readonly BriefDocumentVersion[];
}

/** Shows uploaded source briefs, newest first. */
export function BriefPageBody({ eventId, versions }: BriefPageBodyProps) {
  const orderedVersions = [...versions].sort(
    (left, right) => right.versionNumber - left.versionNumber,
  );

  return (
    <section className={cn("py-8 sm:py-10")}>
      <div className={cn("max-w-2xl")}>
        <h2 className={cn("m-0 text-lg font-semibold text-foreground")}>
          Source briefs
        </h2>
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
