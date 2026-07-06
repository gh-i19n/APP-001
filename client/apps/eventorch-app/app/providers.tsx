"use client";

import "@/tools";
import { ThemeProvider } from "next-themes";
import { ReactNode } from "react";
import { SessionProvider } from "@/lib/session";
import { ReactQueryProvider } from "@/lib/react-query/query-provider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <SessionProvider>
        <ReactQueryProvider>{children}</ReactQueryProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}
