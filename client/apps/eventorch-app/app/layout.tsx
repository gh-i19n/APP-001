import { cn } from "@eventorch/ui/lib/utils";
import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { ReactNode } from "react";
import { schibsted, ibmPlexMono } from "./fonts";

export const metadata: Metadata = {
  title: "Eventorch",
  description:
    "Plan every event from Concept to Closeout in one lifecycle workspace.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(schibsted.variable, ibmPlexMono.variable)}
    >
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}


