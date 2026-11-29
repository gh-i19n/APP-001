"use client";

import { BASE_URL } from "@/infrastructure/http/httpConfig";
import { tokenManager } from "@/infrastructure/http/token-manager";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

/**
 * Personal SSE stream for assignment and notification changes that are not
 * tied to an event the current browser has already opened.
 */
export function useUserNotificationStream(enabled = true) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    let source: EventSource | null = null;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;

    const invalidatePersonalWorkspace = () => {
      void queryClient.invalidateQueries({
        queryKey: notificationsQueryKeys.notifications.all(),
      });
      void queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === "collaboration" &&
          query.queryKey[2] === "notifications",
      });
      void queryClient.invalidateQueries({
        queryKey: eventCatalogQueryKeys.events.all,
      });
      void queryClient.invalidateQueries({
        queryKey: collaborationQueryKeys.collaboration.myWorkOrg(),
      });
      void queryClient.invalidateQueries({
        queryKey: collaborationQueryKeys.collaboration.myIssuesOrg(),
      });
      void queryClient.invalidateQueries({
        queryKey: collaborationQueryKeys.collaboration.unassignedIssuesOrg(),
      });
    };

    const handle = (raw: string) => {
      try {
        const topic = (JSON.parse(raw) as { topic?: string }).topic;
        if (topic === "notification") invalidatePersonalWorkspace();
      } catch {
        return;
      }
    };

    const connect = async () => {
      const token = await tokenManager.getAccessToken();
      if (cancelled || !token) return;
      const url = `${BASE_URL}/api/v1/notifications/stream?access_token=${encodeURIComponent(token)}`;
      source = new EventSource(url);
      source.onmessage = (event) => handle(event.data);
      source.onerror = () => {
        source?.close();
        source = null;
        if (!cancelled) retry = setTimeout(connect, 5000);
      };
    };

    void connect();

    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      source?.close();
    };
  }, [enabled, queryClient]);
}

import { collaborationQueryKeys } from "@/features/collaboration/services/query-keys";
import { eventCatalogQueryKeys } from "@/features/event-catalog/services/query-keys";
import { notificationsQueryKeys } from "@/features/notifications/services/query-keys";
