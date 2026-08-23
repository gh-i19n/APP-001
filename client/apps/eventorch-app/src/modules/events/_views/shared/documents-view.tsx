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
      className="group flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3 transition-colors hover:border-primary/40 hover:bg-surface-subtle"
      href={`/events/${eventId}/documents/${document.id}`}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary-subtle text-primary">
        <Icon name="DocumentText" size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">
          {document.filename}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-foreground-muted">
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
        className="shrink-0 text-foreground-muted transition-colors group-hover:text-primary"
        name="ArrowRight2"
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
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Documents
        </p>
        <h1 className="mt-2 font-sans text-3xl font-semibold text-foreground">
          All documents for this event
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted">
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
            <div className="rounded-lg border border-dashed border-border bg-surface px-6 py-10 text-center">
              <Icon className="mx-auto text-foreground-muted" name="DocumentText" size={24} />
              <p className="m-0 mt-3 text-sm text-foreground-muted">
                No documents yet. Upload a brief on the Brief page to see it
                here.
              </p>
            </div>
          )}
        </div>

        {eventId ? (
          <p className="mt-8 text-xs text-foreground-muted">
            Looking for the brief content itself, not just the source file?{" "}
            <Link
              className="font-medium text-primary hover:underline"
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
