import { cn } from "@eventorch/ui/lib/utils";
import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { ReactNode } from "react";
import { fraunces, interTight, jetbrainsMono } from "./fonts";

export const metadata: Metadata = {
  title: "Starter App — eventorch",
  description: "Built with eventorch",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(fraunces.variable, interTight.variable, jetbrainsMono.variable)}
    >
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}


