import { geist, geistMono } from "@/app/fonts";
import "@/app/globals.css";
import { Providers } from "@/infrastructure/providers";
import { cn } from "@eventorch/ui/lib/utils";
import type { Metadata } from "next";
import { ReactNode } from "react";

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
      className={cn(geist.variable, geistMono.variable)}
    >
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
