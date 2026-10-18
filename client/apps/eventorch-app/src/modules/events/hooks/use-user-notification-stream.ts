"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { BASE_URL } from "@/lib/http/httpConfig";
import { tokenManager } from "@/lib/http/token-manager";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";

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
        queryKey: queryKeyRegistry.notifications.all(),
      });
      void queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === "collaboration" &&
          query.queryKey[2] === "notifications",
      });
      void queryClient.invalidateQueries({ queryKey: queryKeyRegistry.events.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeyRegistry.collaboration.myWorkOrg(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeyRegistry.collaboration.myIssuesOrg(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeyRegistry.collaboration.unassignedIssuesOrg(),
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
