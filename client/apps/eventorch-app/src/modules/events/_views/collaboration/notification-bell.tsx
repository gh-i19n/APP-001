"use client";

import { Button } from "@eventorch/ui/components/button";
import { MainButton } from "@eventorch/ui/lib/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@eventorch/ui/components/popover";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useEventNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "../../hooks/use-collaboration";
import { useUserNotificationStream } from "../../hooks/use-user-notification-stream";
import type { UserNotificationDto } from "../../types/collaboration";

function relativeTime(iso: string): string {
  const elapsedMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(elapsedMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

/**
 * Personal notification inbox, optionally scoped to one event.
 */
export function NotificationBell({
  eventId,
}: {
  readonly eventId: string | undefined;
}) {
  useUserNotificationStream(eventId === undefined);
  const notificationsQuery = useEventNotifications(eventId);
  const markRead = useMarkNotificationRead(eventId);
  const markAllRead = useMarkAllNotificationsRead(eventId);
  const notifications = notificationsQuery.data ?? [];
  const unreadCount = notifications.filter(
    (notification) => notification.readAt === null,
  ).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          className="relative size-9 border-rule bg-eo-card p-0 text-ink-4 shadow-none hover:text-ink sm:size-8"
          type="button"
          variant="outline"
        >
          <Icon name="Notification" size={15} />
          {unreadCount > 0 ? (
            <span
              aria-hidden
              className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-accent font-mono text-xs leading-none text-paper"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b border-rule px-4 py-3">
          <p className="m-0 text-sm font-semibold text-ink">Notifications</p>
          {unreadCount > 0 ? (
            <MainButton
              isDisabled={markAllRead.isPending}
              onClick={() => markAllRead.mutate(undefined)}
              size="sm"
              type="button"
              variant="ghost"
            >
              Mark all read
            </MainButton>
          ) : null}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="m-0 px-4 py-6 text-center text-sm text-ink-4">
              Nothing yet — assignments, comments, and gate changes appear here.
            </p>
          ) : (
            <ul className="m-0 list-none divide-y divide-rule p-0">
              {notifications.map((notification: UserNotificationDto) => (
                <li key={notification.id}>
                  <MainButton
                    variant="ghost"
                    className="h-auto w-full items-start justify-start gap-2.5 rounded-none px-4 py-3 text-left font-normal shadow-none hover:bg-paper"
                    onClick={() => {
                      if (notification.readAt === null) {
                        markRead.mutate(notification.id);
                      }
                    }}
                    type="button"
                  >
                    <span
                      aria-hidden
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${
                        notification.readAt === null ? "bg-accent" : "bg-rule"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm ${
                          notification.readAt === null
                            ? "font-semibold text-ink"
                            : "text-ink-3"
                        }`}
                      >
                        {notification.title}
                      </span>
                      {notification.body ? (
                        <span className="mt-0.5 block truncate text-xs text-ink-4">
                          {notification.body}
                        </span>
                      ) : null}
                      <span className="mt-1 block text-xs text-ink-5">
                        {relativeTime(notification.createdAt)}
                      </span>
                    </span>
                  </MainButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
