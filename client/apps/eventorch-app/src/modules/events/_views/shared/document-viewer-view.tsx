"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  useEventDocument,
  useEventDocumentContent,
} from "../../hooks/use-documents";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** POI/PDFBox text extraction preserves real paragraph breaks — split on
 * blank lines rather than rendering the extracted text as one flat block. */
function toParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function DocumentViewerView() {
  const params = useParams<{
    readonly eventId?: string;
    readonly documentId?: string;
  }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const documentId =
    typeof params.documentId === "string" ? params.documentId : undefined;

  const { data: doc } = useEventDocument(eventId, documentId);
  const { data: blob, isLoading } = useEventDocumentContent(
    eventId,
    documentId,
  );
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  function handleDownload() {
    if (!objectUrl || !doc) return;
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = doc.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  const isPdf = doc?.contentType === "application/pdf";
  const paragraphs = doc?.extractedText ? toParagraphs(doc.extractedText) : [];
  const hasTextPreview = !isPdf && paragraphs.length > 0;

  return (
    <DesignShell active="documents">
      <section className="mx-auto w-full max-w-5xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <Link
          className="inline-flex items-center gap-1 text-xs font-medium text-foreground-muted hover:text-foreground"
          href={eventId ? `/events/${eventId}/documents` : "/events"}
        >
          <Icon name="ArrowLeft2" size={12} />
          Back to Documents
        </Link>

        {isLoading || !doc ? (
          <div className="mt-6 space-y-3">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-96 rounded-xl" />
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="m-0 font-sans text-2xl font-semibold text-foreground">
                  {doc.filename}
                </h1>
                <p className="mt-1 text-xs text-foreground-muted">
                  {formatSize(doc.sizeBytes)} ·{" "}
                  {new Intl.DateTimeFormat(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(doc.uploadedAt))}
                </p>
              </div>
              <MainButton
                isDisabled={!objectUrl}
                onClick={handleDownload}
                size="sm"
                variant="outline"
              >
                <Icon name="DocumentDownload" size={13} />
                Download original
              </MainButton>
            </div>

            <div className="mt-6 overflow-hidden rounded-xl border border-border bg-surface">
              {isPdf && objectUrl ? (
                <iframe
                  className="h-[75vh] w-full"
                  src={objectUrl}
                  title={doc.filename}
                />
              ) : hasTextPreview ? (
                <div>
                  <div className="border-b border-border bg-surface-subtle px-6 py-3">
                    <p className="m-0 text-xs text-foreground-muted">
                      Extracted content — text only, original layout not
                      preserved.
                    </p>
                  </div>
                  <div className="max-h-[75vh] overflow-y-auto p-6">
                    <div className="mx-auto max-w-2xl space-y-4">
                      {paragraphs.map((paragraph, index) => (
                        <p
                          className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-foreground"
                          key={index}
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 p-16 text-center">
                  <Icon className="text-foreground-muted" name="DocumentText" size={32} />
                  <p className="m-0 text-sm text-foreground-muted">
                    This file type can&apos;t be previewed in the browser.
                    Download it to view the original document.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </DesignShell>
  );
}
