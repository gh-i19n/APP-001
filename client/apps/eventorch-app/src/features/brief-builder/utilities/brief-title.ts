/** Compatibility with existing drafts whose generated names include a status suffix. */
export function cleanBriefTitle(
  value: string | null | undefined,
): string | null {
  return value?.replace(/\s*\(working title\)\s*$/i, "").trim() || null;
}
