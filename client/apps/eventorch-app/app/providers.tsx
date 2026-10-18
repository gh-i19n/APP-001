"use client";

import "@/tools";
import { ThemeProvider } from "next-themes";
import { ReactNode } from "react";
import { SessionProvider } from "@/lib/session";
import { ReactQueryProvider } from "@/lib/react-query/query-provider";
import { Toaster } from "@eventorch/ui/components/sonner";
import { ViewerTimeProvider } from "@eventorch/ui/lib/utils/viewer-time-provider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <SessionProvider>
        <ViewerTimeProvider>
          <ReactQueryProvider>
            {children}
            {/*
              Keep the Toaster inside React Query as well as ThemeProvider. Toast
              descriptions can contain rich React content from existing
              InlineNotice call sites, including mutation-driven controls.
            */}
            <Toaster />
          </ReactQueryProvider>
        </ViewerTimeProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}
