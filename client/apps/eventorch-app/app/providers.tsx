"use client";

import "@/tools";
import { ThemeProvider } from "next-themes";
import { ReactNode } from "react";
import { SessionProvider } from "@/lib/session";
import { ReactQueryProvider } from "@/lib/react-query/query-provider";
import { Toaster } from "@eventorch/ui/components/sonner";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <SessionProvider>
        <ReactQueryProvider>{children}</ReactQueryProvider>
        {/*
          The single Toaster the whole app renders into. It must live inside
          ThemeProvider because the shared Toaster reads `useTheme` to match
          light/dark. Until this was mounted every `toast()` call in the app
          was a silent no-op — the toast was created but had nowhere to render.
        */}
        <Toaster />
      </SessionProvider>
    </ThemeProvider>
  );
}
