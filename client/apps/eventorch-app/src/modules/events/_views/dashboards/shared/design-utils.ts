import type { EventorchTone } from "./design-types";

export function scoreBucket(score: number) {
  const bounded = Math.max(0, Math.min(100, Math.round(score)));
  return Math.round(bounded / 10) * 10;
}

export function scoreClass(score: number) {
  return `w-[${scoreBucket(score)}%]`;
}

export function toneClass(tone: EventorchTone) {
  const map: Record<EventorchTone, string> = {
    ok: "bg-ok",
    warn: "bg-warn",
    risk: "bg-risk",
    accent: "bg-accent",
    info: "bg-info",
  };
  return map[tone];
}

export function pillClass(tone: EventorchTone) {
  const map: Record<EventorchTone, string> = {
    ok: "bg-ok-tint border-transparent text-ok",
    warn: "bg-warn-tint border-transparent text-warn",
    risk: "bg-risk-tint border-transparent text-risk",
    accent: "bg-accent-tint border-transparent text-accent-ink",
    info: "bg-info-tint border-transparent text-info",
  };
  return map[tone];
}

export function streamClass(tone: string) {
  const map: Record<string, string> = {
    green: "bg-ok",
    brass: "bg-accent",
    blue: "bg-info",
    copper: "bg-[var(--stream-copper)]",
    risk: "bg-risk",
    ink: "bg-ink-3",
  };
  return map[tone] ?? "bg-ink-3";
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
