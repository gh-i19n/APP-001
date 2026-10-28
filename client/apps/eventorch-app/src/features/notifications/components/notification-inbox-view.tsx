"use client";

import {
  useEventNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/features/collaboration/hooks/use-collaboration";
import { EventCatalogShell } from "@/features/event-catalog/components/event-catalog-shell";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { NotificationFeedItem } from "@/features/notifications/components/notification-bell";
import { feedback } from "@/infrastructure/services/feedback";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { BreadcrumbTrail } from "@eventorch/ui/components/breadcrumbs";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageHeader } from "@eventorch/ui/components/page-header";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const PAGE_SIZE = 25;

export function NotificationInboxView() {
  const searchParams = useSearchParams();
  const eventId = searchParams.get("eventId") || undefined;
  const eventDetails = useEventAuthorization(eventId);
  const [page, setPage] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const feed = useEventNotifications(eventId, {
    page,
    size: PAGE_SIZE,
    unreadOnly,
  });
  const markRead = useMarkNotificationRead(eventId);
  const markAllRead = useMarkAllNotificationsRead(eventId);
  const data = feed.data;
  const eventName =
    eventDetails.data?.name ??
    data?.items.find((notification) => notification.eventName)?.eventName ??
    "Event";

  useEffect(() => {
    if (!feed.isFetching && data?.items.length === 0 && page > 0) {
      setPage((current) => Math.max(0, current - 1));
    }
  }, [data?.items.length, feed.isFetching, page]);

  const handleMarkAll = async () => {
    try {
      const markedCount = await markAllRead.mutateAsync(undefined);
      if (unreadOnly) setPage(0);
      feedback.success(
        markedCount === 1
          ? "1 notification marked as read"
          : `${markedCount} notifications marked as read`,
      );
    } catch (error) {
      feedback.error(error, "Couldn't mark notifications as read.");
    }
  };

  const toolbar = (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div aria-label="Filter notifications" className="flex flex-wrap gap-2">
        <ActionButton
          aria-pressed={!unreadOnly}
          onClick={() => {
            setPage(0);
            setUnreadOnly(false);
          }}
          size="sm"
          type="button"
          variant={!unreadOnly ? "secondary" : "outline"}
        >
          All
          {data && !unreadOnly ? ` · ${data.totalItems}` : ""}
        </ActionButton>
        <ActionButton
          aria-pressed={unreadOnly}
          onClick={() => {
            setPage(0);
            setUnreadOnly(true);
          }}
          size="sm"
          type="button"
          variant={unreadOnly ? "secondary" : "outline"}
        >
          Unread
          {data ? ` · ${data.unreadCount}` : ""}
        </ActionButton>
      </div>
      <div className="flex flex-wrap gap-2">
        {eventId ? (
          <ActionButton
            type="button"
            href="/notifications"
            size="sm"
            variant="outline"
          >
            All events
          </ActionButton>
        ) : null}
        {data && data.unreadCount > 0 ? (
          <ActionButton
            isDisabled={markAllRead.isPending}
            onClick={handleMarkAll}
            size="sm"
            type="button"
            variant="outline"
          >
            {markAllRead.isPending ? "Marking…" : "Mark all read"}
          </ActionButton>
        ) : null}
      </div>
    </div>
  );

  return (
    <EventCatalogShell
      contentClassName="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-6 lg:py-10"
      notificationEventId={eventId}
    >
      {eventId ? (
        <BreadcrumbTrail
          ariaLabel="Notification navigation"
          className="mb-4 min-w-0 max-w-full overflow-x-auto"
          items={[
            { label: "Events", href: "/events" },
            { label: eventName, href: `/events/${eventId}/overview` },
            { label: "Notifications" },
          ]}
        />
      ) : null}
      <PageHeader
        description={
          eventId
            ? "Updates and decisions for this event, in one place."
            : "Updates and decisions across the events you work on."
        }
        eyebrow={eventId ? undefined : "Your workspace"}
        title="Notifications"
      />
      {toolbar}

      <section aria-label="Notification history" className="mt-6">
        {feed.isPending ? (
          <div aria-label="Loading notifications" className="grid gap-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <LoadingSkeleton className="h-24 w-full rounded-lg" key={index} />
            ))}
          </div>
        ) : feed.isError ? (
          <InlineNotice tone="danger" role="alert">
            <Icon name="Danger" />
            <InlineNoticeTitle>Notifications could not load</InlineNoticeTitle>
            <InlineNoticeDescription>
              <span>Check your connection or access, then try again.</span>
              <ActionButton
                onClick={() => void feed.refetch()}
                size="sm"
                type="button"
                variant="outline"
              >
                Try again
              </ActionButton>
            </InlineNoticeDescription>
          </InlineNotice>
        ) : !data?.items.length ? (
          <EmptyState
            className="bg-surface"
            description={
              unreadOnly
                ? "You have no unread notifications. New event updates will appear here."
                : "Assignments, decisions, and work updates will appear here."
            }
            icon={<Icon name="Notification" size={20} />}
            title={unreadOnly ? "You're all caught up" : "No notifications yet"}
          />
        ) : (
          <>
            <ul className="m-0 grid list-none gap-3 p-0">
              {data.items.map((notification) => (
                <NotificationFeedItem
                  eventId={eventId}
                  key={notification.id}
                  markRead={markRead}
                  notification={notification}
                />
              ))}
            </ul>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p
                aria-live="polite"
                className="m-0 text-sm text-foreground-muted"
              >
                {data.totalItems === 1
                  ? "1 notification"
                  : `${data.totalItems} notifications`}
                {unreadOnly ? " · unread" : ""}
                {data.totalItems > 0 ? ` · page ${data.page + 1}` : ""}
              </p>
              <nav aria-label="Notification pages" className="flex gap-2">
                <ActionButton
                  isDisabled={!data.hasPrevious || feed.isFetching}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Previous
                </ActionButton>
                <ActionButton
                  isDisabled={!data.hasNext || feed.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Next
                </ActionButton>
              </nav>
            </div>
          </>
        )}
      </section>
    </EventCatalogShell>
  );
}
