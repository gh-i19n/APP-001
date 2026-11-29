"use client";

import { useEffect, useState } from "react";

/** Only same-origin paths can be resumed after authentication. */
export function safeLoginReturnPath(): string | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("returnTo");
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\"))
    return null;
  try {
    const destination = new URL(value, window.location.origin);
    return destination.origin === window.location.origin
      ? `${destination.pathname}${destination.search}${destination.hash}`
      : null;
  } catch {
    return null;
  }
}

export function briefBuilderReturnPath(): string | null {
  const path = safeLoginReturnPath();
  return path && /^\/brief-builder\/[0-9a-f-]{36}(?:\?|$)/i.test(path)
    ? path
    : null;
}

/** Keeps the continuation when changing between login and registration. */
export function useAuthContinuationHref(path: "/login" | "/register"): string {
  const [href, setHref] = useState<string>(path);
  useEffect(() => {
    const returnTo = safeLoginReturnPath();
    setHref(
      returnTo ? `${path}?returnTo=${encodeURIComponent(returnTo)}` : path,
    );
  }, [path]);
  return href;
}
