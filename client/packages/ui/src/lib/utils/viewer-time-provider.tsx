"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  getBrowserDateTimeContext,
  setViewerDateTimeContext,
  type DateTimeContext,
} from "./date-time";

const ViewerTimeContext = createContext<DateTimeContext | null>(null);

/** Resolves device locale and timezone after hydration to keep server markup stable. */
export function ViewerTimeProvider({ children }: { children: ReactNode }) {
  const [context, setContext] = useState<DateTimeContext | null>(null);

  useEffect(() => {
    const refreshBrowserContext = () => {
      const browserContext = getBrowserDateTimeContext();
      setViewerDateTimeContext(browserContext);
      setContext(browserContext);
    };

    refreshBrowserContext();
    window.addEventListener("focus", refreshBrowserContext);
    document.addEventListener("visibilitychange", refreshBrowserContext);
    return () => {
      window.removeEventListener("focus", refreshBrowserContext);
      document.removeEventListener("visibilitychange", refreshBrowserContext);
      setViewerDateTimeContext(null);
    };
  }, []);

  return (
    <ViewerTimeContext.Provider value={context}>
      {children}
    </ViewerTimeContext.Provider>
  );
}

/** Provides the viewer's device context to date/time displays. Null means unresolved. */
export function useViewerDateTimeContext(): DateTimeContext | null {
  return useContext(ViewerTimeContext);
}
