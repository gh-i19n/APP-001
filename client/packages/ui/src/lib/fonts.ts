import { Geist, Geist_Mono } from "next/font/google";

/**
 * Loads the design system's primary variable font once for every Next.js app
 * that consumes the shared UI package.
 */
export const geist = Geist({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal"],
  variable: "--font-geist",
  display: "swap",
});

/** Loads the related mono family used for timestamps, IDs, and tabular data. */
export const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal"],
  variable: "--font-geist-mono",
  display: "swap",
});
