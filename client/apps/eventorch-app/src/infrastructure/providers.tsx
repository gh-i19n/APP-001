"use client";

import { ReactQueryProvider } from "@/infrastructure/query/query-provider";
import { SessionProvider } from "@/infrastructure/session/index";
import "@/infrastructure/tools/register-tools";
import { ViewerTimeProvider } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { AppToaster } from "@eventorch/ui/components/app-toaster";
import { ThemeProvider } from "next-themes";
import { ReactNode } from "react";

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
            <AppToaster />
          </ReactQueryProvider>
        </ViewerTimeProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}
