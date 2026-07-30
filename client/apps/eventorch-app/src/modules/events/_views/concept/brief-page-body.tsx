"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import type { BriefDocumentVersion } from "../../types/corporate-planning";

interface BriefPageBodyProps {
  readonly eventId: string | undefined;
  readonly hasUnderstanding: boolean;
  readonly versions: readonly BriefDocumentVersion[];
}

/** Formats source-version timestamps for the evidence ledger. */
function formatVersionDate(createdAt: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(createdAt));
}

const sourceLabel: Record<BriefDocumentVersion["source"], string> = {
  PASTED: "Pasted text",
  UPLOADED: "Uploaded file",
};

/**
 * Source material panel for the Brief page. The Brief Understanding remains
 * the primary working artifact; source versions stay here as linked evidence.
 */
export function BriefPageBody({
  eventId,
  hasUnderstanding,
  versions,
}: BriefPageBodyProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10">
      <div className="grid gap-5 border-t border-rule pt-8 lg:grid-cols-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-4">
            Source material
          </p>
          <h2 className="mt-2 font-serif text-2xl font-medium text-ink">
            Source history
          </h2>
        </div>
        <div className="lg:col-span-2">
          <p className="m-0 max-w-2xl text-sm leading-relaxed text-ink-4">
          Keep the raw client material here as evidence. The Brief Understanding
            above remains the working baseline the team confirms and sends for
            review.
          </p>
          {hasUnderstanding ? (
            <p className="mt-2 text-xs font-medium text-ink-5">
              The latest source feeds the current interpreted baseline.
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-7 border-y border-rule">
        {versions.length > 0 ? (
          versions.map((version) => {
            const content = (
              <>
                <span className="flex items-start gap-3">
                  <Icon
                    className="mt-1 shrink-0 text-accent"
                    name="FileText"
                    size={16}
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      Version {version.versionNumber}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-5">
                      {sourceLabel[version.source]}
                      <span aria-hidden className="mx-2 text-rule">
                        /
                      </span>
                      {formatVersionDate(version.createdAt)}
                    </span>
                  </span>
                </span>
                <span className="min-w-0 text-sm leading-relaxed text-ink-3 sm:col-span-3">
                  {version.preview}
                </span>
                {version.documentId ? (
                  <Icon
                    className="absolute right-0 top-5 text-ink-5 transition-colors group-hover:text-accent"
                    name="ChevronRight"
                    size={16}
                  />
                ) : null}
              </>
            );

            return version.documentId && eventId ? (
              <Link
                className="group relative grid gap-4 border-b border-rule py-5 pr-8 last:border-b-0 sm:grid-cols-4"
                href={`/events/${eventId}/documents/${version.documentId}`}
                key={version.id}
              >
                {content}
              </Link>
            ) : (
              <div
                className="relative grid gap-4 border-b border-rule py-5 pr-8 last:border-b-0 sm:grid-cols-4"
                key={version.id}
              >
                {content}
              </div>
            );
          })
        ) : (
          <p className="m-0 py-6 text-sm text-ink-4">
            Upload or paste the client&apos;s brief to generate the Brief
            Understanding, the shared document this event is planned from.
          </p>
        )}
      </div>
    </section>
  );
}
