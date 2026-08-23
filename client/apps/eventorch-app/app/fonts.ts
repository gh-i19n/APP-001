import { IBM_Plex_Mono, Schibsted_Grotesk } from "next/font/google";

/**
 * Schibsted Grotesk — a calm, editorial grotesque (Schibsted's news brands)
 * that reads precise and considered rather than startup-generic. It carries
 * the whole UI and the display/wordmark role in one family, so hierarchy comes
 * from size, weight, and tracking instead of a second family.
 */
export const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal", "italic"],
  variable: "--font-schibsted",
  display: "swap",
});

/**
 * IBM Plex Mono — professional, tabular-friendly monospace for timestamps,
 * eyebrows, and metadata. Distinct from the DevTools-default monospaces.
 */
export const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-plex-mono",
  display: "swap",
});
