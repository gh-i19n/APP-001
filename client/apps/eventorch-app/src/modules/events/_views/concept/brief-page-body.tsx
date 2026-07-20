'use client'

import { Button } from '@eventorch/ui/components/button'
import Link from 'next/link'
import type { BriefDocumentVersion } from '../../types/corporate-planning'

interface BriefPageBodyProps {
  readonly eventId: string | undefined
  readonly hasUnderstanding: boolean
  readonly versions: readonly BriefDocumentVersion[]
  readonly onUploadNewVersion: () => void
}

function formatVersionDate(createdAt: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(createdAt))
}

const sourceLabel: Record<BriefDocumentVersion['source'], string> = {
  PASTED: 'Pasted text',
  UPLOADED: 'Uploaded file',
}

/**
 * The Brief page — mirrors the Eventorch design project's
 * templates/concept-brief.html 1:1. Deliberately does not repeat the
 * event-details block (that lives in the header and the events list, not
 * on every Concept page), and version metadata is cleaned up per the
 * template's note: no character counts, no time-of-day precision, sentence
 * case instead of shouting caps.
 */
export function BriefPageBody({
  eventId,
  hasUnderstanding,
  versions,
  onUploadNewVersion,
}: BriefPageBodyProps) {
  return (
    <div className="mx-auto max-w-7xl px-8 py-10">
      <div className="mb-7">
        <p className="text-xs font-medium uppercase tracking-widest text-ink-4">
          Concept
        </p>
        <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ink">
          Brief
        </h1>
        <p className="mt-2 max-w-160 text-sm text-muted-foreground">
          The source material for this event — paste, upload, or edit it
          here. No event-details block repeated here; that lives in the
          header above and the events list, not copied onto every Concept
          page.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-card px-5 py-4.5">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-medium text-foreground">
              Event brief
            </span>
            {hasUnderstanding ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-tint px-2.5 py-0.75 text-xs font-medium text-ok">
                ✓ Analyzed
              </span>
            ) : null}
          </div>
          <Button
            onClick={onUploadNewVersion}
            size="sm"
            type="button"
            variant="outline"
          >
            {hasUnderstanding ? 'Upload a new version' : 'Upload brief'}
          </Button>
        </div>

        <div className="bg-paper p-5">
          {hasUnderstanding && eventId ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-info-tint px-4.5 py-4">
              <p className="m-0 text-sm text-info">
                This brief has been turned into a Brief Understanding. Review
                it and settle any open decisions there.
              </p>
              <Button asChild className="shrink-0" size="sm" variant="primary">
                <Link href={`/events/${eventId}/concept/understanding`}>
                  Open Brief Understanding
                </Link>
              </Button>
            </div>
          ) : null}

          {versions.length > 0 ? (
            <div className="flex flex-col gap-3">
              {versions.map((version) => (
                <div
                  className="rounded-lg border border-border p-4.5"
                  key={version.id}
                >
                  <div className="mb-2.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Version {version.versionNumber}
                    </span>
                    <span>·</span>
                    <span>{sourceLabel[version.source]}</span>
                    <span>·</span>
                    <span>{formatVersionDate(version.createdAt)}</span>
                  </div>
                  <div className="rounded-lg bg-muted px-4 py-3.5 text-sm leading-relaxed">
                    {version.preview}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 text-sm text-muted-foreground">
              Upload or paste the client&apos;s brief to generate the Brief
              Understanding — the shared document this event is planned
              from.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
