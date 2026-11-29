import type { BriefDocumentVersion } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import Link from "next/link";

interface BriefSourceVersionRowProps {
  readonly current: boolean;
  readonly eventId: string | undefined;
  readonly version: BriefDocumentVersion;
}

const sourceLabel: Record<BriefDocumentVersion["source"], string> = {
  PASTED: "Pasted text",
  UPLOADED: "Uploaded file",
  GENERATED: "Generated source brief",
};

/** Formats a source timestamp as concise evidence metadata. */
function formatVersionDate(
  createdAt: string,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string {
  return (
    formatViewerDate(
      createdAt,
      {
        month: "short",
        day: "numeric",
        year: "numeric",
      },
      viewerTime,
    ) ?? "Time unavailable"
  );
}

/**
 * Renders one source version with the same content whether or not it is linked
 * to a stored document. The current source is elevated; historical versions
 * stay as quiet audit rows.
 */
export function BriefSourceVersionRow({
  current,
  eventId,
  version,
}: BriefSourceVersionRowProps) {
  const viewerTime = useViewerDateTimeContext();
  const content = (
    <>
      <span
        className={cn("flex min-w-0 items-start gap-3 sm:w-64 sm:shrink-0")}
      >
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-lg bg-primary-subtle text-primary",
          )}
        >
          <Icon name="DocumentText" size={16} />
        </span>
        <span className={cn("min-w-0")}>
          <span className={cn("block text-sm font-semibold text-foreground")}>
            {current ? "Current source" : `Version ${version.versionNumber}`}
          </span>
          <span className={cn("mt-1 block text-xs text-foreground-muted")}>
            {sourceLabel[version.source]} ·{" "}
            {formatVersionDate(version.createdAt, viewerTime)}
          </span>
        </span>
      </span>
      <span
        className={cn("min-w-0 text-sm leading-relaxed text-foreground-muted")}
      >
        {version.preview}
      </span>
      {version.documentId ? (
        <Icon
          className={cn(
            "shrink-0 text-foreground-muted transition-colors group-hover:text-primary",
          )}
          name="ArrowRight"
          size={15}
        />
      ) : null}
    </>
  );
  const className = cn(
    "group grid gap-4 rounded-xl px-4 py-4 sm:flex sm:items-center",
    current ? "bg-surface border border-border" : "hover:bg-surface-subtle",
  );

  return version.documentId && eventId ? (
    <Link
      className={className}
      href={`/events/${eventId}/documents/${version.documentId}`}
    >
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
