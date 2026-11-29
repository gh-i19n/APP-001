"use client";

import {
  useEventDocuments } from "@/features/documents/hooks/use-documents";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import type { EventDocumentDto } from "@eventorch/api/contracts/documents";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
  ContentPanelTitle,
  } from "@eventorch/ui/components/content-panel";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";

const DOCUMENT_TYPE_LABEL: Record<string, string> = {
  BRIEF_SOURCE: "Brief source",
  SERVICE_BOOKING_OFFER: "Provider offer",
  SERVICE_BOOKING_AGREEMENT: "Booking agreement",
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(
  value: string,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string {
  return (
    formatViewerDate(value, undefined, viewerTime ?? undefined) ??
    "Time unavailable"
  );
}

function DocumentRow({
  document,
  eventId,
}: {
  readonly document: EventDocumentDto;
  readonly eventId: string;
}) {
  const viewerTime = useViewerDateTimeContext();
  return (
    <tr className="group hover:bg-surface-subtle">
      <RecordTableCell className="min-w-[20rem] py-4">
        <Link
          className="flex min-w-0 items-center gap-3"
          href={`/events/${eventId}/documents/${document.id}`}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-surface-subtle text-foreground-muted">
            <Icon name="DocumentText" size={18} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-foreground">
              {document.filename}
            </span>
            <span className="mt-1 block truncate text-xs text-foreground-muted/70">
              Uploaded {formatDate(document.uploadedAt, viewerTime)}
            </span>
          </span>
        </Link>
        {document.serviceEngagementId ? (
          <Link
            className="ml-13 mt-1 inline-flex items-center gap-1 text-xs text-foreground-muted underline-offset-4 hover:text-foreground hover:underline"
            href={`/events/${eventId}/coordination/services/${document.serviceEngagementId}`}
          >
            <Icon name="Briefcase" size={13} />
            Open service
          </Link>
        ) : null}
      </RecordTableCell>
      <RecordTableCell>
        <StatusPill className="w-fit" variant="secondary">
          {DOCUMENT_TYPE_LABEL[document.documentType] ?? document.documentType}
        </StatusPill>
      </RecordTableCell>
      <RecordTableCell className="whitespace-nowrap text-xs text-foreground-muted">
        {formatSize(document.sizeBytes)}
      </RecordTableCell>
      <RecordTableCell className="w-12 text-right">
        <Link
          aria-label={`Open ${document.filename}`}
          className="inline-flex rounded-md p-1 text-foreground-muted transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          href={`/events/${eventId}/documents/${document.id}`}
        >
          <Icon aria-hidden="true" name="ArrowRight2" size={16} />
        </Link>
      </RecordTableCell>
    </tr>
  );
}

export function DocumentsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const {
    data: documents,
    error,
    isError,
    isLoading,
  } = useEventDocuments(eventId);
  const [search, setSearch] = useState("");

  const filteredDocuments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return documents ?? [];
    return (documents ?? []).filter((document) =>
      `${document.filename} ${document.documentType}`
        .toLowerCase()
        .includes(query),
    );
  }, [documents, search]);

  return (
    <DesignShell active="documents">
      <PageContainer as="section" className="pb-14 pt-6 lg:pb-16">
        {/* <BreadcrumbTrail
          className="mb-6"
          items={[
            {
              href: eventId ? `/events/${eventId}` : "/events",
              label: "Event overview",
            },
            { label: "Documents" },
          ]}
        /> */}

        <PageHeader
          actions={
            eventId ? (
              <ActionButton
                type="button"
                href={`/events/${eventId}/concept/brief`}
                icon={<Icon name="DocumentText" size={14} />}
                isLeftIconVisible
                variant="outline"
              >
                Open Brief
              </ActionButton>
            ) : null
          }
          description="Review event source files, provider offers and booking agreements in one place."
          title="Documents"
        />

        {isError ? (
          <InlineNotice
            className="mt-8"
            title="Documents could not be loaded"
            tone="danger"
          >
            {error instanceof Error
              ? error.message
              : "Refresh the page and try again."}
          </InlineNotice>
        ) : (
          <ContentPanel className="mt-8 overflow-hidden">
            <ContentPanelHeader className="px-5 py-4 flex items-center justify-between">
              <div>
                <ContentPanelTitle className="text-base">
                  Event documents
                </ContentPanelTitle>
                <p className="m-0 mt-1 text-xs text-foreground-muted">
                  {documents?.length ?? 0}{" "}
                  {documents?.length === 1 ? "file" : "files"} attached to this
                  event
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Icon
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted"
                  name="SearchNormal"
                  size={15}
                />
                <TextInput
                  aria-label="Search documents"
                  className="pl-9"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search documents"
                  value={search}
                />
              </div>
            </ContentPanelHeader>

            {isLoading ? (
              <ContentPanelBody className="space-y-3 p-5">
                <LoadingSkeleton className="h-16 w-full" />
                <LoadingSkeleton className="h-16 w-full" />
                <LoadingSkeleton className="h-16 w-full" />
              </ContentPanelBody>
            ) : filteredDocuments.length > 0 ? (
              <ContentPanelBody>
                <RecordTable>
                  <RecordTableHeader>
                    <tr>
                      <RecordTableHeading>Name</RecordTableHeading>
                      <RecordTableHeading>Type</RecordTableHeading>
                      <RecordTableHeading>Size</RecordTableHeading>
                      <RecordTableHeading className="w-12 text-right">
                        <span className="sr-only">Open</span>
                      </RecordTableHeading>
                    </tr>
                  </RecordTableHeader>
                  <tbody>
                    {filteredDocuments.map((document) => (
                      <DocumentRow
                        document={document}
                        eventId={eventId!}
                        key={document.id}
                      />
                    ))}
                  </tbody>
                </RecordTable>
              </ContentPanelBody>
            ) : (
              <EmptyState
                actions={
                  !search && eventId ? (
                    <ActionButton
                      type="button"
                      href={`/events/${eventId}/concept/brief`}
                      variant="outline"
                    >
                      Go to Brief
                    </ActionButton>
                  ) : null
                }
                className="min-h-72 rounded-none border-0"
                description={
                  search
                    ? "Try a different filename or document type."
                    : "Upload a brief from the Brief page to add the first source document to this event."
                }
                icon={
                  <Icon
                    name={search ? "SearchNormal" : "DocumentText"}
                    size={20}
                  />
                }
                title={search ? "No matching documents" : "No documents yet"}
              />
            )}
          </ContentPanel>
        )}
      </PageContainer>
    </DesignShell>
  );
}
