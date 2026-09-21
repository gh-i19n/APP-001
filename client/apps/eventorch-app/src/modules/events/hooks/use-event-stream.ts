"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { BASE_URL } from "@/lib/http/httpConfig";
import { tokenManager } from "@/lib/http/token-manager";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { invalidateBudgetData } from "./use-budget";

/**
 * Live collaboration stream. Opens an SSE connection to the event and, on
 * each server nudge, invalidates the affected React Query keys so the data
 * refetches immediately — the payload never rides the stream, only a signal.
 * Existing polling stays as the graceful fallback if the stream drops.
 *
 * EventSource cannot set an Authorization header, so the access token rides
 * the query string; the connection is torn down and reopened on error with a
 * freshly-read token, which also covers token expiry.
 */
export function useEventStream(eventId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!eventId) return;

    let source: EventSource | null = null;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;

    const invalidate = (queryKey: readonly unknown[]) =>
      void queryClient.invalidateQueries({ queryKey });

    const handle = (raw: string) => {
      let topic: string | undefined;
      try {
        topic = (JSON.parse(raw) as { topic?: string }).topic;
      } catch {
        return;
      }
      if (topic === "notification") {
        invalidate(queryKeyRegistry.collaboration.notifications(eventId));
        invalidate(queryKeyRegistry.notifications.list());
        invalidate(["collaboration", eventId, "leadership"]);
        invalidate(["collaboration", eventId, "team"]);
        invalidate(queryKeyRegistry.events.all);
        invalidate(queryKeyRegistry.collaboration.myWork(eventId));
        invalidate(queryKeyRegistry.collaboration.myWorkOrg());
        invalidate(queryKeyRegistry.corporate.teamMembers(eventId));
        invalidate(queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId));
        return;
      }
      if (topic === "review") {
        // A client decided on the portal (UOB / Big Idea / approval). These
        // caches are keyed by planId, which the stream doesn't carry, so
        // invalidate by prefix — only one plan is ever in view.
        invalidate(["corporate-planning", "brief-understanding"]);
        invalidate(["corporate-planning", "brief-understanding-review-status"]);
        invalidate(["corporate-planning", "big-idea"]);
        invalidate(["corporate-planning", "big-idea-review-status"]);
        invalidate(queryKeyRegistry.planning.approvals(eventId));
        invalidate(
          queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
        );
        invalidate(queryKeyRegistry.corporate.planningIssues(eventId));
        // The stage-gate checklist (e.g. "Client approval granted") reads
        // stage readiness separately from the dashboard snapshot — without
        // this it stayed stale until a manual refresh even though the
        // approval itself had already landed.
        invalidate(["events", eventId, "stage-readiness"]);
        return;
      }
      if (topic === "package-collaboration") {
        // The signal intentionally carries no package data. Invalidate the
        // event's package-feed prefix and let authenticated REST refetch it.
        invalidate(["collaboration", eventId, "package"]);
        invalidate(queryKeyRegistry.collaboration.activity(eventId));
        invalidate(queryKeyRegistry.collaboration.notifications(eventId));
        invalidate(queryKeyRegistry.notifications.list());
        return;
      }
      // Event-wide change: refresh the collaboration + planning surfaces.
      invalidate(queryKeyRegistry.collaboration.activity(eventId));
      invalidate(queryKeyRegistry.collaboration.myWork(eventId));
      invalidate(["collaboration", eventId, "tasks"]);
      invalidate(queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId));
      invalidate(queryKeyRegistry.corporate.planningIssues(eventId));
      invalidate(["events", eventId, "stage-readiness"]);
      // Budget is a shared single source of truth edited from three places
      // (Event details, UOB, Budget page). Different surfaces can be keyed
      // by the UUID or the canonical slug, so match by shape rather than by
      // this component's own identifier value.
      invalidateBudgetData(queryClient);
    };

    const connect = async () => {
      const token = await tokenManager.getAccessToken();
      if (cancelled || !token) return;
      const url = `${BASE_URL}/api/v1/events/${eventId}/collaboration/stream?access_token=${encodeURIComponent(token)}`;
      source = new EventSource(url);
      source.onmessage = (event) => handle(event.data);
      source.onerror = () => {
        source?.close();
        source = null;
        // Manual reconnect with a fresh token (EventSource would otherwise
        // retry the same, possibly-expired, URL).
        if (!cancelled) retry = setTimeout(connect, 5000);
      };
    };

    void connect();

    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      source?.close();
    };
  }, [eventId, queryClient]);
}
