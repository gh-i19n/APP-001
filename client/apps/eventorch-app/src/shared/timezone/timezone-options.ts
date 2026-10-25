import type { Option } from "@eventorch/ui/components/inputs/index";
import { formatTimeZoneOffset } from "@eventorch/ui/lib/utils/date-time";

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
  return formatTimeZoneOffset(timezone);
}

const TIMEZONES = [...new Set([...getSupportedTimezones(), "UTC"])].map(
  (timezone) => ({
    timezone,
    ...offsetFor(timezone),
  }),
);

export const EVENT_TIMEZONE_OPTIONS: Option[] = TIMEZONES.sort(
  (left, right) =>
    left.minutes - right.minutes || left.timezone.localeCompare(right.timezone),
).map(({ timezone, label }) => ({
  value: timezone,
  label: `${label} ${timezone.replaceAll("_", " ")}`,
}));
