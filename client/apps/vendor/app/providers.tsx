"use client";

import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";
import { ViewerTimeProvider } from "@eventorch/ui/lib/utils/viewer-time-provider";

export function Providers({ children }: { readonly children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <ViewerTimeProvider>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </ViewerTimeProvider>
    </ThemeProvider>
  );
}
