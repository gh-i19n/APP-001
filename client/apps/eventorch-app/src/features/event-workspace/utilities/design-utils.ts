import type { EventorchTone } from "@/features/event-workspace/types/design-types";

/** Normalizes a percentage to the nearest supported ten-point progress step. */
export function scoreBucket(score: number) {
  const bounded = Math.max(0, Math.min(100, Math.round(score)));
  return Math.round(bounded / 10) * 10;
}

const SCORE_WIDTH_CLASS: Record<number, string> = {
  0: "w-0",
  10: "w-1/10",
  20: "w-1/5",
  30: "w-3/10",
  40: "w-2/5",
  50: "w-1/2",
  60: "w-3/5",
  70: "w-7/10",
  80: "w-4/5",
  90: "w-9/10",
  100: "w-full",
};

/** Returns a statically discoverable Tailwind width for a normalized score. */
export function scoreClass(score: number) {
  return SCORE_WIDTH_CLASS[scoreBucket(score)] ?? "w-0";
}

/** Maps a dashboard tone to the canonical solid semantic color role. */
export function toneClass(tone: EventorchTone) {
  const map: Record<EventorchTone, string> = {
    ok: "bg-success",
    warn: "bg-warning",
    risk: "bg-danger",
    accent: "bg-primary",
    info: "bg-primary",
  };
  return map[tone];
}

/** Maps a dashboard tone to the canonical subtle badge treatment. */
export function pillClass(tone: EventorchTone) {
  const map: Record<EventorchTone, string> = {
    ok: "bg-success-subtle border-transparent text-success",
    warn: "bg-warning-subtle border-transparent text-warning",
    risk: "bg-danger-subtle border-transparent text-danger",
    accent: "bg-primary-subtle border-transparent text-primary",
    info: "bg-primary-subtle border-transparent text-primary",
  };
  return map[tone];
}

/** Converts legacy stream labels from domain data into canonical palette roles. */
export function streamClass(tone: string) {
  const map: Record<string, string> = {
    green: "bg-success",
    brass: "bg-primary",
    blue: "bg-primary",
    copper: "bg-primary",
    risk: "bg-danger",
    ink: "bg-foreground-muted",
  };
  return map[tone] ?? "bg-foreground-muted";
}

export function initialsFromName(name: string) {
  const parts = name
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "EO";
  if (parts.length === 1) return parts[0]?.slice(0, 2).toUpperCase() ?? "EO";
  return `${parts[0]?.[0] ?? "E"}${parts[1]?.[0] ?? "O"}`.toUpperCase();
}

export function readableStatus(tone: EventorchTone) {
  if (tone === "ok") return "On track";
  if (tone === "warn") return "Not ready";
  if (tone === "risk") return "At risk";
  if (tone === "info") return "Review";
  return "Active";
}

export function normaliseRiskLevel(level: string) {
  const value = level.toLowerCase();
  if (value.includes("crit") || value.includes("block")) return "crit";
  if (value.includes("high")) return "high";
  if (value.includes("low")) return "low";
  return "med";
}
