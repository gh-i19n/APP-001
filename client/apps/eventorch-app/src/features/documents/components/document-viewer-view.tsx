"use client";

import {
  useEventDocument,
  useEventDocumentContent,
} from "@/features/documents/hooks/use-documents";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import {
  PageEyebrow,
  PropertyLabel,
} from "@eventorch/ui/components/typography";
import { formatViewerDateTime } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";
import { ScrollableRegion } from "@eventorch/ui/components/workflow-controls";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

const DOCUMENT_TYPE_LABEL: Record<string, string> = {
  BRIEF_SOURCE: "Brief source",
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
    formatViewerDateTime(
      value,
      {
        dateStyle: "medium",
        timeStyle: "short",
      },
      viewerTime,
    ) ?? "Time unavailable"
  );
}

type DocumentBlock =
  | { readonly kind: "eyebrow"; readonly text: string }
  | { readonly kind: "title"; readonly text: string }
  | { readonly kind: "subtitle"; readonly text: string }
  | { readonly kind: "heading"; readonly text: string }
  | { readonly kind: "label"; readonly label: string; readonly value: string }
  | { readonly kind: "paragraph"; readonly text: string }
  | { readonly kind: "list"; readonly items: readonly string[] };

const DOCUMENT_LABELS = [
  "Date and time",
  "Event format",
  "Event name",
  "Event type",
  "Company",
  "Theme",
  "Venue",
  "Event Purpose",
];

function toDocumentBlocks(text: string): DocumentBlock[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const blocks: DocumentBlock[] = [];
  let paragraphLines: string[] = [];
  let titleSeen = false;
  let subtitleSeen = false;
  let sectionSeen = false;

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ kind: "paragraph", text: paragraphLines.join(" ") });
      paragraphLines = [];
    }
  };

  const addListItem = (item: string) => {
    const previous = blocks.at(-1);
    if (previous?.kind === "list") {
      blocks[blocks.length - 1] = {
        kind: "list",
        items: [...previous.items, item],
      };
    } else {
      blocks.push({ kind: "list", items: [item] });
    }
  };

  for (const line of lines) {
    const knownLabel = DOCUMENT_LABELS.find((item) => line.startsWith(item));
    const delimitedLabel = line.match(
      /^([^:\t]{2,40}?)(?::\s*|\t+|\s{2,})(\S.+)$/,
    );
    const label = knownLabel ?? delimitedLabel?.[1]?.trim();
    const value = knownLabel
      ? line
          .slice(knownLabel.length)
          .replace(/^[:\s-]+/, "")
          .trim()
      : delimitedLabel?.[2]?.trim();

    if (label) {
      flushParagraph();
      if (value) {
        blocks.push({ kind: "label", label, value });
      } else {
        blocks.push({ kind: "heading", text: label });
      }
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      flushParagraph();
      sectionSeen = true;
      blocks.push({ kind: "heading", text: line });
      continue;
    }

    const listItem = line.match(/^(?:[-–—•]|\d+[.)])\s+(.+)$/);
    if (listItem) {
      flushParagraph();
      addListItem(listItem[1]);
      continue;
    }

    if (
      line.length < 80 &&
      /^[A-Z][A-Z\s/&-]+$/.test(line) &&
      line.split(" ").length <= 8
    ) {
      flushParagraph();
      blocks.push({ kind: "eyebrow", text: line });
      continue;
    }

    if (!sectionSeen && !titleSeen) {
      flushParagraph();
      blocks.push({ kind: "title", text: line });
      titleSeen = true;
      continue;
    }

    if (!sectionSeen && !subtitleSeen) {
      flushParagraph();
      blocks.push({ kind: "subtitle", text: line });
      subtitleSeen = true;
      continue;
    }

    if (
      sectionSeen &&
      line.length < 72 &&
      /^[A-Z]/.test(line) &&
      !/[.!?]$/.test(line) &&
      line.split(/\s+/).length <= 8
    ) {
      flushParagraph();
      blocks.push({ kind: "heading", text: line });
      continue;
    }

    paragraphLines.push(line);
  }

  flushParagraph();
  return blocks;
}

function DocumentBlockView({
  block,
  index,
}: {
  readonly block: DocumentBlock;
  readonly index: number;
}) {
  if (block.kind === "eyebrow") {
    return (
      <PageEyebrow className="mb-3 mt-8 first:mt-0" key={index}>
        {block.text}
      </PageEyebrow>
    );
  }

  if (block.kind === "title") {
    return (
      <h2
        className="m-0 max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-foreground"
        key={index}
      >
        {block.text}
      </h2>
    );
  }

  if (block.kind === "subtitle") {
    return (
      <p
        className="m-0 mt-3 max-w-2xl text-base leading-7 text-foreground-muted"
        key={index}
      >
        {block.text}
      </p>
    );
  }

  if (block.kind === "heading") {
    return (
      <section className="mt-10" key={index}>
        <h3 className="m-0 text-lg font-semibold tracking-tight text-foreground">
          {block.text}
        </h3>
        <div aria-hidden="true" className="mt-3 border-b border-border" />
      </section>
    );
  }

  if (block.kind === "label") {
    return (
      <div
        className="grid gap-1 border-b border-border/70 py-3.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6"
        key={`${block.label}-${index}`}
      >
        <PropertyLabel className="pt-0.5">{block.label}</PropertyLabel>
        <p className="m-0 text-sm leading-6 text-foreground">{block.value}</p>
      </div>
    );
  }

  if (block.kind === "list") {
    return (
      <ul className="m-0 mt-5 space-y-2 pl-5 text-[15px] leading-7" key={index}>
        {block.items.map((item, itemIndex) => (
          <li key={`${itemIndex}-${item.slice(0, 20)}`}>{item}</li>
        ))}
      </ul>
    );
  }

  return (
    <p className="m-0 mt-5 text-[15px] leading-8 text-foreground" key={index}>
      {block.text}
    </p>
  );
}

export function DocumentViewerView() {
  const viewerTime = useViewerDateTimeContext();
  const params = useParams<{
    readonly eventId?: string;
    readonly documentId?: string;
  }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const documentId =
    typeof params.documentId === "string" ? params.documentId : undefined;
  const documentQuery = useEventDocument(eventId, documentId);
  const contentQuery = useEventDocumentContent(eventId, documentId);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!contentQuery.data) {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(contentQuery.data);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [contentQuery.data]);

  const doc = documentQuery.data;
  const isPdf = doc?.contentType === "application/pdf";
  const blocks = doc?.extractedText ? toDocumentBlocks(doc.extractedText) : [];
  const hasTextPreview = !isPdf && blocks.length > 0;

  function handleDownload() {
    if (!objectUrl || !doc) return;
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = doc.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  return (
    <DesignShell active="documents">
      <PageContainer as="section" className="pb-14 pt-6 lg:pb-16">
        {documentQuery.isError ? (
          <InlineNotice title="Document could not be loaded" tone="danger">
            {documentQuery.error instanceof Error
              ? documentQuery.error.message
              : "Return to Documents and try again."}
          </InlineNotice>
        ) : documentQuery.isLoading || !doc ? (
          <div className="space-y-6">
            <div className="space-y-3">
              <LoadingSkeleton className="h-8 w-2/5" />
              <LoadingSkeleton className="h-4 w-1/3" />
            </div>
            <LoadingSkeleton className="h-[70vh] w-full rounded-xl" />
          </div>
        ) : (
          <>
            <PageHeader
              actions={
                <ActionButton
                  type="button"
                  icon={<Icon name="DocumentDownload" size={14} />}
                  isDisabled={!objectUrl}
                  isLeftIconVisible
                  onClick={handleDownload}
                >
                  Download original
                </ActionButton>
              }
              className=""
              description={
                <span className="flex flex-wrap items-center gap-2">
                  <StatusPill variant="secondary">
                    {DOCUMENT_TYPE_LABEL[doc.documentType] ?? doc.documentType}
                  </StatusPill>
                  <span>{formatSize(doc.sizeBytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Added {formatDate(doc.uploadedAt, viewerTime)}</span>
                </span>
              }
              title={
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-surface-subtle text-foreground-muted">
                    <Icon name="DocumentText" size={18} />
                  </span>
                  <span className="wrap-break-word">{doc.filename}</span>
                </span>
              }
            />

            <div className="mt-12">
              <ContentPanel className="min-w-0 overflow-hidden p-0">
                <ContentPanelHeader className="flex flex-wrap items-center justify-between px-5 py-4">
                  <div>
                    <ContentPanelTitle className="text-base">
                      Preview
                    </ContentPanelTitle>
                    <ContentPanelDescription className="mt-1 text-xs">
                      {isPdf
                        ? "Original PDF layout"
                        : hasTextPreview
                          ? "Extracted text view"
                          : "Original file download"}
                    </ContentPanelDescription>
                  </div>
                  <StatusPill variant="outline">Read only</StatusPill>
                </ContentPanelHeader>

                {contentQuery.isError ? (
                  <InlineNotice
                    className="m-5"
                    title="Preview could not be loaded"
                    tone="danger"
                  >
                    Download the original file to view it locally.
                  </InlineNotice>
                ) : contentQuery.isLoading ? (
                  <div className="space-y-4 p-5">
                    <LoadingSkeleton className="h-5 w-1/3" />
                    <LoadingSkeleton className="h-5 w-4/5" />
                    <LoadingSkeleton className="h-5 w-2/3" />
                    <LoadingSkeleton className="h-96 w-full" />
                  </div>
                ) : isPdf && objectUrl ? (
                  <iframe
                    className="h-[min(72vh,780px)] w-full bg-surface-subtle"
                    src={objectUrl}
                    title={`Preview of ${doc.filename}`}
                  />
                ) : hasTextPreview ? (
                  <ScrollableRegion className="h-[min(72vh,780px)] bg-surface-subtle">
                    <article className="mx-auto my-4 min-h-224 max-w-208 bg-surface px-6 py-10 shadow-xl sm:my-8 sm:px-14 sm:py-14">
                      {blocks.map((block, index) => (
                        <DocumentBlockView
                          block={block}
                          index={index}
                          key={`${block.kind}-${index}`}
                        />
                      ))}
                    </article>
                  </ScrollableRegion>
                ) : (
                  <EmptyState
                    className="min-h-80 rounded-none border-0"
                    description="This file type does not have an in-browser preview. Download the original file to open it in its native application."
                    icon={<Icon name="DocumentDownload" size={20} />}
                    title="Preview unavailable"
                    actions={
                      <ActionButton
                        type="button"
                        icon={<Icon name="DocumentDownload" size={14} />}
                        isLeftIconVisible
                        isDisabled={!objectUrl}
                        onClick={handleDownload}
                      >
                        Download file
                      </ActionButton>
                    }
                  />
                )}
              </ContentPanel>
            </div>
          </>
        )}
      </PageContainer>
    </DesignShell>
  );
}
