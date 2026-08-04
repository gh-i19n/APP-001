"use client";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import type { BriefDocumentVersion } from "../../types/corporate-planning";
import { BriefSourceVersionRow } from "./brief-source-version-row";

interface BriefPageBodyProps {
  readonly eventId: string | undefined;
  readonly versions: readonly BriefDocumentVersion[];
}

/**
 * Presents source uploads as the evidence trail behind the interpreted Brief.
 * The newest source receives visual priority while older versions remain
 * available for audit without competing with the working document.
 */
export function BriefPageBody({
  eventId,
  versions,
}: BriefPageBodyProps) {
  const orderedVersions = [...versions].sort(
    (left, right) => right.versionNumber - left.versionNumber,
  );

  return (
    <section className={cn("py-8 sm:py-10")}>
      <div className={cn("max-w-2xl")}>
        <p className={cn("text-xs font-semibold uppercase tracking-widest text-foreground-muted")}>
          Evidence trail
        </p>
        <h2 className={cn("mt-2 text-2xl font-semibold text-foreground")}>
          Client source history
        </h2>
        <p className={cn("mt-2 text-sm leading-relaxed text-foreground-muted")}>
          Every uploaded brief remains attached to the interpretation it
          informed, so revisions can be traced without replacing the record.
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
        <Empty className={cn("mt-8 bg-surface-subtle shadow-xs")}>
          <EmptyMedia variant="icon">
            <Icon name="FileText" />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>No source brief yet</EmptyTitle>
            <EmptyDescription>
              Upload or paste the client brief to generate the planning
              baseline.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </section>
  );
}
