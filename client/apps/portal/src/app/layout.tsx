import "@/app/globals.css";
import { Providers } from "@/infrastructure/providers";
import { geist, geistMono } from "@eventorch/ui/lib/fonts";
import { cn } from "@eventorch/ui/lib/utils";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Eventorch Portal",
  description: "Your event planning portal",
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
