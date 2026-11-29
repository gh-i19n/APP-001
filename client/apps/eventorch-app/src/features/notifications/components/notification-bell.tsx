"use client";

import {
  useEventNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/features/collaboration/hooks/use-collaboration";
import { getNotificationDestination } from "@/features/notifications/utilities/notification-destination";
import { useUserNotificationStream } from "@/infrastructure/realtime/use-user-notification-stream";
import { feedback } from "@/infrastructure/services/feedback";
import type { UserNotificationDto } from "@eventorch/api/contracts/collaboration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { cn } from "@eventorch/ui/lib/utils";
import { formatTimestamp } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { PopoverPanel } from "@eventorch/ui/components/popover-panel";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { useRouter } from "next/navigation";

export function formatNotificationTime(iso: string): string {
  return formatTimestamp(iso, "Recently");
}

export function NotificationFeedItem({
  notification,
  eventId,
  markRead,
}: {
  readonly notification: UserNotificationDto;
  readonly eventId: string | undefined;
  readonly markRead: ReturnType<typeof useMarkNotificationRead>;
}) {
  const router = useRouter();
  const viewerTime = useViewerDateTimeContext();
  const destination = getNotificationDestination(notification);

  const openDestination = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
    if (!destination) return;

    if (notification.readAt === null) {
      try {
        await markRead.mutateAsync(notification.id);
      } catch (error) {
        feedback.error(error, "Couldn't open this notification. Try again.");
        return;
      }
    }
    router.push(destination);
  };

  const markInformationalRead = async () => {
    try {
      await markRead.mutateAsync(notification.id);
      feedback.success("Notification marked as read");
    } catch (error) {
      feedback.error(error, "Couldn't mark this notification as read.");
    }
  };

  const message = (
    <span className="min-w-0 flex-1">
      <span className="flex items-start gap-2">
        <span
          aria-hidden
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-full",
            notification.readAt === null ? "bg-primary" : "bg-transparent",
          )}
        />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block text-sm leading-5",
              notification.readAt === null
                ? "font-medium text-foreground"
                : "text-foreground-muted",
            )}
          >
            {notification.title}
          </span>
          {notification.body ? (
            <span className="mt-1 block line-clamp-2 text-xs leading-5 text-foreground-muted">
              {notification.body}
            </span>
          ) : null}
          <span className="mt-1.5 block text-xs text-foreground-muted">
            {formatTimestamp(notification.createdAt, "Recently", viewerTime)}
            {" · "}
            {notification.eventName ??
              (eventId ? "This event" : "Event notification")}
          </span>
        </span>
      </span>
    </span>
  );

  return (
    <li className="rounded-md bg-surface-subtle px-3 py-2.5">
      {destination ? (
        <ActionButton
          type="button"
          isDisabled={markRead.isPending && notification.readAt === null}
          className="h-auto w-full items-start justify-start whitespace-normal rounded-none p-0 text-left font-normal shadow-none hover:bg-transparent"
          href={destination}
          onClick={openDestination}
          variant="ghost"
        >
          {message}
        </ActionButton>
      ) : (
        <div className="flex items-start gap-2">{message}</div>
      )}
      {!destination && notification.readAt === null ? (
        <div className="ml-4 mt-2">
          <ActionButton
            isDisabled={markRead.isPending}
            onClick={markInformationalRead}
            size="sm"
            type="button"
            variant="link"
          >
            Mark read
          </ActionButton>
        </div>
      ) : null}
    </li>
  );
}

/** A short notification preview, with the complete history available in the inbox. */
export function NotificationBell({
  eventId,
}: {
  readonly eventId: string | undefined;
}) {
  useUserNotificationStream();
  const notificationsQuery = useEventNotifications(eventId, { size: 8 });
  const markRead = useMarkNotificationRead(eventId);
  const markAllRead = useMarkAllNotificationsRead(eventId);
  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const inboxHref = eventId
    ? `/notifications?eventId=${encodeURIComponent(eventId)}`
    : "/notifications";

  const markAll = async () => {
    try {
      const markedCount = await markAllRead.mutateAsync(undefined);
      feedback.success(
        markedCount === 1
          ? "1 notification marked as read"
          : `${markedCount} notifications marked as read`,
      );
    } catch (error) {
      feedback.error(error, "Couldn't mark notifications as read.");
    }
  };

  return (
    <PopoverPanel
      align="end"
      contentClassName="w-[min(24rem,calc(100vw-2rem))] p-0"
      trigger={
        <ActionButton
          ariaLabel={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          className="relative size-9 border-border bg-surface p-0 text-foreground-muted shadow-none hover:text-foreground sm:size-8"
          size="default"
          type="button"
          variant="outline"
        >
          <Icon name="Notification" size={15} />
          {unreadCount > 0 ? (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-primary px-1 font-mono text-[10px] font-light leading-none text-surface"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </ActionButton>
      }
    >
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="m-0 text-sm font-semibold text-foreground">
              Notifications
            </p>
            <p className="m-0 mt-0.5 text-xs text-foreground-muted">
              {eventId ? "For this event" : "Across your events"}
            </p>
          </div>
          {unreadCount > 0 ? (
            <ActionButton
              isDisabled={markAllRead.isPending}
              onClick={markAll}
              size="sm"
              type="button"
              variant="ghost"
            >
              {markAllRead.isPending ? "Marking…" : "Mark all read"}
            </ActionButton>
          ) : null}
        </div>
        <div className="max-h-[min(26rem,65dvh)] overflow-y-auto px-3 pb-3">
          {notificationsQuery.isPending ? (
            <div aria-label="Loading notifications" className="space-y-2 py-1">
              {Array.from({ length: 3 }).map((_, index) => (
                <LoadingSkeleton className="h-20 w-full" key={index} />
              ))}
            </div>
          ) : notificationsQuery.isError ? (
            <InlineNotice tone="danger" role="alert">
              <Icon name="Danger" />
              <InlineNoticeTitle>Notifications could not load</InlineNoticeTitle>
              <InlineNoticeDescription>
                <span>Check your connection and try again.</span>
                <ActionButton
                  onClick={() => void notificationsQuery.refetch()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </InlineNoticeDescription>
            </InlineNotice>
          ) : notifications.length === 0 ? (
            <EmptyState
              align="start"
              className="border-0 bg-transparent px-1 py-5"
              description="Assignments, decisions, and work updates will appear here."
              icon={<Icon name="Notification" size={18} />}
              title="No notifications yet"
            />
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {notifications.map((notification) => (
                <NotificationFeedItem
                  eventId={eventId}
                  key={notification.id}
                  markRead={markRead}
                  notification={notification}
                />
              ))}
            </ul>
          )}
        </div>
        <div className="px-3 pb-3">
          <ActionButton
            type="button"
            className="w-full"
            href={inboxHref}
            size="sm"
            variant="outline"
          >
            View all notifications
          </ActionButton>
        </div>
    </PopoverPanel>
  );
}
