export function humanize(value: string | null | undefined): string {
  if (!value) return "";
  const cleaned = value.replaceAll("_", " ").trim();
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
