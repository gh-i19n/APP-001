"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import type { BriefDocumentVersion } from "../../types/corporate-planning";

interface BriefPageBodyProps {
  readonly eventId: string | undefined;
  readonly hasUnderstanding: boolean;
  readonly versions: readonly BriefDocumentVersion[];
  readonly onUploadNewVersion: () => void;
}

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
  onUploadNewVersion,
}: BriefPageBodyProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6 lg:px-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-4">
            Source material
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
            Brief versions
          </h2>
        </div>
        <Button
          onClick={onUploadNewVersion}
          size="sm"
          type="button"
          variant={hasUnderstanding ? "outline" : "primary"}
        >
          <Icon className="mr-2 size-4" name="Upload" />
          {hasUnderstanding ? "Upload new source" : "Upload brief"}
        </Button>
      </div>
      <div className="mb-5 max-w-2xl text-sm leading-relaxed text-ink-4">
        <p className="m-0">
          Keep the raw client material here as evidence. The Brief Understanding
          above is the working baseline the team confirms and sends for review.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-card px-5 py-4">
          <span className="text-sm font-medium text-foreground">
            Source archive
          </span>
          {hasUnderstanding ? (
            <span className="text-xs text-muted-foreground">
              Feeding the current baseline
            </span>
          ) : null}
        </div>

        <div className="bg-paper p-5">
          {versions.length > 0 ? (
            <div className="flex flex-col gap-3">
              {versions.map((version) => {
                const content = (
                  <>
                    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent-tint text-accent">
                      <Icon name="FileText" size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          Version {version.versionNumber}
                        </span>
                        <span>{sourceLabel[version.source]}</span>
                        <span>{formatVersionDate(version.createdAt)}</span>
                      </span>
                      <span className="block rounded-lg bg-muted px-4 py-3 text-sm leading-relaxed text-ink-3">
                        {version.preview}
                      </span>
                    </span>
                    {version.documentId ? (
                      <Icon
                        className="shrink-0 text-ink-4 transition-colors group-hover:text-accent"
                        name="ChevronRight"
                        size={16}
                      />
                    ) : null}
                  </>
                );

                return version.documentId && eventId ? (
                  <Link
                    className="group flex items-start gap-3 rounded-lg border border-border p-4 transition-colors hover:border-accent/40 hover:bg-paper-2"
                    href={`/events/${eventId}/documents/${version.documentId}`}
                    key={version.id}
                  >
                    {content}
                  </Link>
                ) : (
                  <div
                    className="flex items-start gap-3 rounded-lg border border-border p-4"
                    key={version.id}
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="m-0 text-sm text-muted-foreground">
              Upload or paste the client&apos;s brief to generate the Brief
              Understanding, the shared document this event is planned from.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
