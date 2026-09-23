import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import type { ReactNode } from "react";
import { cn } from "@eventorch/ui/lib/utils";
import { geist, geistMono } from "@eventorch/ui/lib/fonts";

export const metadata: Metadata = {
  title: "Eventorch Vendor Portal",
  description: "Service provider workspace for Eventorch events",
};

export default function RootLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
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
