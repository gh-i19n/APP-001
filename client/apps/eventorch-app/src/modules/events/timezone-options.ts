import type { Option } from "@eventorch/ui/lib/inputs";

const COMMON_TIMEZONES = [
  "Africa/Abidjan",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Africa/Lagos",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/New_York",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Hong_Kong",
  "Asia/Kolkata",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Europe/Berlin",
  "Europe/London",
  "Europe/Paris",
  "Pacific/Auckland",
  "UTC",
];

function getSupportedTimezones(): string[] {
  const intlWithTimezones = Intl as typeof Intl & {
    supportedValuesOf?: (key: "timeZone") => string[];
  };
  return intlWithTimezones.supportedValuesOf?.("timeZone") ?? COMMON_TIMEZONES;
}

function offsetFor(timezone: string): { minutes: number; label: string } {
  try {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      timeZoneName: "longOffset",
    }).formatToParts(new Date());
    const rawOffset = parts.find((part) => part.type === "timeZoneName")?.value;
    const match = rawOffset?.match(/^GMT(?:(?<sign>[+-])(?<hours>\d{1,2}):(?<minutes>\d{2}))?$/);
    if (match?.groups) {
      const sign = match.groups.sign === "-" ? -1 : 1;
      const hours = Number(match.groups.hours ?? 0);
      const minutes = Number(match.groups.minutes ?? 0);
      const totalMinutes = sign * (hours * 60 + minutes);
      const absoluteHours = String(Math.floor(Math.abs(totalMinutes) / 60)).padStart(2, "0");
      const absoluteMinutes = String(Math.abs(totalMinutes) % 60).padStart(2, "0");
      const offsetLabel = `${totalMinutes < 0 ? "-" : "+"}${absoluteHours}:${absoluteMinutes}`;
      return { minutes: totalMinutes, label: `(GMT ${offsetLabel})` };
    }
  } catch {
    // A browser with incomplete Intl timezone data falls back to UTC ordering.
  }
  return { minutes: 0, label: "(GMT +00:00)" };
}

const TIMEZONES = [...new Set([...getSupportedTimezones(), "UTC"])].map((timezone) => ({
  timezone,
  ...offsetFor(timezone),
}));

export const EVENT_TIMEZONE_OPTIONS: Option[] = TIMEZONES
  .sort((left, right) => left.minutes - right.minutes || left.timezone.localeCompare(right.timezone))
  .map(({ timezone, label }) => ({
    value: timezone,
    label: `${label} ${timezone.replaceAll("_", " ")}`,
  }));
