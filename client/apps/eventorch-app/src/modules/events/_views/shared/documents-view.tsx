"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { DesignShell } from "../dashboards/shared/design-shell";
import { useEventDocuments } from "../../hooks/use-documents";
import type { EventDocumentDto } from "../../types/documents";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DOCUMENT_TYPE_LABEL: Record<string, string> = {
  BRIEF_SOURCE: "Brief source",
};

function DocumentRow({
  document,
  eventId,
}: {
  readonly document: EventDocumentDto;
  readonly eventId: string;
}) {
  return (
    <Link
      className="group flex items-center gap-3 rounded-lg border border-rule bg-eo-card px-4 py-3 transition-colors hover:border-accent/40 hover:bg-paper-2"
      href={`/events/${eventId}/documents/${document.id}`}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent-tint text-accent">
        <Icon name="FileText" size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">
          {document.filename}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-5">
          <span>
            {DOCUMENT_TYPE_LABEL[document.documentType] ??
              document.documentType}
          </span>
          <span>·</span>
          <span>{formatSize(document.sizeBytes)}</span>
          <span>·</span>
          <span>
            {new Intl.DateTimeFormat(undefined, {
              dateStyle: "medium",
            }).format(new Date(document.uploadedAt))}
          </span>
        </span>
      </span>
      <Icon
        className="shrink-0 text-ink-4 transition-colors group-hover:text-accent"
        name="ChevronRight"
        size={16}
      />
    </Link>
  );
}

export function DocumentsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const { data: documents, isLoading } = useEventDocuments(eventId);

  return (
    <DesignShell active="documents">
      <section className="mx-auto w-full max-w-3xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Documents
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          All documents for this event
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Every file uploaded to this event lives here.
        </p>

        <div className="mt-8 space-y-2">
          {isLoading ? (
            <>
              <Skeleton className="h-16 rounded-lg" />
              <Skeleton className="h-16 rounded-lg" />
            </>
          ) : documents && documents.length > 0 ? (
            documents.map((document) => (
              <DocumentRow
                document={document}
                eventId={eventId!}
                key={document.id}
              />
            ))
          ) : (
            <div className="rounded-lg border border-dashed border-rule bg-eo-card px-6 py-10 text-center">
              <Icon className="mx-auto text-ink-4" name="FileText" size={24} />
              <p className="m-0 mt-3 text-sm text-ink-4">
                No documents yet. Upload a brief on the Brief page to see it
                here.
              </p>
            </div>
          )}
        </div>

        {eventId ? (
          <p className="mt-8 text-xs text-ink-5">
            Looking for the brief content itself, not just the source file?{" "}
            <Link
              className="font-medium text-accent hover:underline"
              href={`/events/${eventId}/concept/brief`}
            >
              Open the Brief Understanding
            </Link>
            .
          </p>
        ) : null}
      </section>
    </DesignShell>
  );
}
