"use client";

import { Toaster } from "../primitives/sonner";

/** Application toast host with the shared semantic theme and placement. */
export function AppToaster() {
  return <Toaster position="bottom-right" richColors closeButton />;
}
