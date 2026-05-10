'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { type Handler, type INotificationPayload, type Status } from './types';

export const EventRegistry = {
  PAYROLL_APPROVE_REQUEST: 'payroll.approve.request',
  PAYROLL_APPROVED: 'payroll.approve.success',
  PAYROLL_REJECTED: 'payroll.approve.rejected',
  PAYROLL_COMPLETED: 'payroll.completed',
  PAYROLL_STATUS: 'payroll.status',
  SALARY_PAID: 'salary.paid',
  WALLET_CREATED_SUCCESS: 'wallet.created.success',
  WALLET_TOP_SUCCESS: 'wallet.topup',
} as const;

export type EventNameType = (typeof EventRegistry)[keyof typeof EventRegistry];

// Re-export from types.ts so existing consumers can import from this module unchanged
export type { NotificationData, INotificationPayload } from './types';

// Normalize server payload shape. Supports:
// 1) { type, data, timestamp }
// 2) { data: { type, data, timestamp } }
function unwrapPayload(input: unknown): INotificationPayload {
  const object = input as Record<string, unknown> | null;
  const nestedData = object?.data;
  if (
    object &&
    typeof object === 'object' &&
    nestedData &&
    typeof nestedData === 'object' &&
    'type' in nestedData
  ) {
    return nestedData as INotificationPayload;
  }
  return input as INotificationPayload;
}

/**
 * Opens a single SSE channel and returns a pub/sub interface.
 *
 * @param channelPath - Path segment appended to NEXT_PUBLIC_SSE_PROGRESS_CHANNEL,
 *   e.g. `notifications/users/${userId}` or `notifications/payrolls/${employeeId}`.
 *   Pass undefined/empty to keep the connection closed.
 * @param token - Bearer token for authentication.
 */
export function useNotifications(channelPath?: string, token?: string) {
  const sourceReference = useRef<EventSource | null>(null);
  const statusReference = useRef<Status>('idle');
  const [status, setStatus] = useState<Status>('idle');
  const listenersReference = useRef<Map<string, Set<Handler>>>(new Map());
  const wildcardReference = useRef<Set<Handler>>(new Set());

  const updateStatus = useCallback((nextStatus: Status) => {
    statusReference.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  const close = useCallback(() => {
    const source = sourceReference.current;
    if (source) {
      source.close();
      sourceReference.current = null;
      updateStatus('closed');
    }
  }, [updateStatus]);

  const on = useCallback(
    <T = unknown>(event: EventNameType | string | '*', handler: Handler<T>) => {
      if (event === '*') {
        wildcardReference.current.add(handler as Handler);
        return () => {
          wildcardReference.current.delete(handler as Handler);
        };
      }
      const key = String(event);
      let set = listenersReference.current.get(key);
      if (!set) {
        set = new Set();
        listenersReference.current.set(key, set);
      }
      set.add(handler as Handler);
      return () => {
        const set_ = listenersReference.current.get(key);
        if (!set_) return;
        set_.delete(handler as Handler);
        if (set_.size === 0) listenersReference.current.delete(key);
      };
    },
    []
  );

  const emit = useCallback(
    (
      eventName: string,
      payload: INotificationPayload,
      raw: MessageEvent<string>
    ) => {
      const specific = listenersReference.current.get(eventName);
      if (specific) {
        for (const function_ of specific) {
          try {
            function_(payload, raw);
          } catch {
            // no-op for individual handler errors
          }
        }
      }
      if (wildcardReference.current.size > 0) {
        for (const function_ of wildcardReference.current) {
          try {
            function_(payload, raw);
          } catch {
            // ignore
          }
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!channelPath || !token) {
      close();
      return;
    }

    updateStatus('connecting');

    const eventSource = new EventSource(
      `${process.env.NEXT_PUBLIC_SSE_PROGRESS_CHANNEL}/${channelPath}`,
      {
        withCredentials: true,
      }
    );

    sourceReference.current = eventSource;

    eventSource.addEventListener('open', () => {
      updateStatus('open');
    });

    eventSource.addEventListener('error', () => {
      updateStatus('error');
    });

    // Default messages where the server does not set a named SSE event
    eventSource.addEventListener('message', (event_: MessageEvent<string>) => {
      try {
        const raw = JSON.parse(event_.data) as unknown;
        const payload: INotificationPayload = unwrapPayload(raw);
        const eventName = payload?.type ?? 'message';
        emit(eventName, payload, event_);
      } catch {
        // ignore parse error
      }
    });

    // Also listen to known event names explicitly if the server uses SSE "event:" names
    for (const eventName of Object.values(EventRegistry)) {
      eventSource.addEventListener(
        eventName,
        (event_: MessageEvent<string>) => {
          try {
            const raw = JSON.parse(event_.data) as unknown;
            const payload: INotificationPayload = unwrapPayload(raw);
            emit(eventName, payload, event_);
          } catch {
            // ignore parse error
          }
        }
      );
    }

    return () => {
      eventSource.close();
      sourceReference.current = null;
      updateStatus('closed');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelPath, token, updateStatus]);

  const getStatus = useCallback(() => statusReference.current, []);

  return { on, close, getStatus, status };
}

export type UseNotificationsReturn = ReturnType<typeof useNotifications>;
