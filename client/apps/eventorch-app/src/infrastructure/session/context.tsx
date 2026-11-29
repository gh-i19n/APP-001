"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { bffClient } from "@/infrastructure/http/bff-client";
import type {
  AppSession,
  SessionStatus,
  UseSessionReturn,
} from "@/infrastructure/session/types";

const SessionContext = createContext<UseSessionReturn>({
  data: null,
  status: "loading",
  refresh: async () => {},
});

async function fetchToken(): Promise<{
  data: AppSession | null;
  status: SessionStatus;
}> {
  try {
    const json = await bffClient.get<{
      user: AppSession["user"];
      accessToken: string;
      expires: number;
    }>("auth/token");
    return {
      data: {
        user: json.user,
        tokens: { accessToken: json.accessToken },
        expires: String(json.expires),
      },
      status: "authenticated",
    };
  } catch {
    return { data: null, status: "unauthenticated" };
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppSession | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");

  const refresh = useCallback(async () => {
    const result = await fetchToken();
    setData(result.data);
    setStatus(result.status);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const result = await fetchToken();
      if (!cancelled) {
        setData(result.data);
        setStatus(result.status);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SessionContext.Provider value={{ data, status, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSessionContext(): UseSessionReturn {
  return useContext(SessionContext);
}
