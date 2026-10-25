"use client";

import { useNoticeDockStore } from "@/features/event-workspace/stores/notice-dock-store";
import {
  isBriefDriftContradiction,
  type ContradictionEntry,
} from "@eventorch/event-documents/utilities/brief-understanding-contradiction";
import { Icon } from "@eventorch/icons";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { useEffect } from "react";

interface UnderstandingActionCardProps {
  readonly contradictions: readonly ContradictionEntry[];
  readonly eventId?: string;
  readonly clarificationQuestionsContent?: React.ReactNode;
  /** Planner workspace only: the notice is announced in the sidebar dock. */
  readonly dockedBriefNotice?: boolean;
}

/** Links same-brief-version conflicts to their single resolution workspace. */
export function UnderstandingActionCard({
  contradictions,
  eventId,
  clarificationQuestionsContent,
  dockedBriefNotice = false,
}: UnderstandingActionCardProps) {
  const notifyNotice = useNoticeDockStore((state) => state.notify);
  const dismissNotice = useNoticeDockStore((state) => state.dismiss);
  const contradictionCount = contradictions.filter(
    isBriefDriftContradiction,
  ).length;
  const noticeKey = `brief-questions-${eventId ?? "workspace"}`;

  useEffect(() => {
    if (!dockedBriefNotice) return;
    if (eventId && contradictionCount > 0) {
      notifyNotice({
        key: noticeKey,
        tone: "warn",
        title: `${contradictionCount} brief contradiction${contradictionCount === 1 ? "" : "s"} need attention`,
        description:
          "Resolve them in Brief contradictions before the Brief can move to Big Idea.",
        href: `/events/${eventId}/concept/open-questions`,
        hrefLabel: "Brief contradictions",
      });
    } else {
      dismissNotice(noticeKey);
    }
    return () => dismissNotice(noticeKey);
  }, [
    dockedBriefNotice,
    eventId,
    contradictionCount,
    noticeKey,
    notifyNotice,
    dismissNotice,
  ]);

  return (
    <div className={cn("mb-10 space-y-4")}>
      {eventId && contradictionCount > 0 && !dockedBriefNotice ? (
        <InlineNotice
          icon={<Icon name="Warning2" size={14} />}
          title={`${contradictionCount} brief contradiction${contradictionCount === 1 ? "" : "s"} need attention`}
          tone="warning"
        >
          <InlineNoticeDescription className="mt-1">
            Resolve these conflicts between brief versions in{" "}
            <Link
              className="font-medium text-warning underline-offset-4 hover:underline"
              href={`/events/${eventId}/concept/open-questions`}
            >
              Brief contradictions
            </Link>
            .
          </InlineNoticeDescription>
        </InlineNotice>
      ) : null}
      {clarificationQuestionsContent}
    </div>
  );
}
