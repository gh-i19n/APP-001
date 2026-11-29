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

// Display modern city names even when a runtime lists an older IANA identifier.
// Values remain unchanged for existing events. Source: https://data.iana.org/time-zones/tzdb/backward
const CITY_NAMES: Readonly<Record<string, string>> = {
  "Asia/Calcutta": "Kolkata",
  "Asia/Katmandu": "Kathmandu",
  "Asia/Rangoon": "Yangon",
  "America/Godthab": "Nuuk",
  "Europe/Kiev": "Kyiv",
};

const referenceDate = new Date();

function zoneName(timezone: string): string {
  if (timezone === "UTC") return "Coordinated Universal Time";
  try {
    return (
      new Intl.DateTimeFormat("en", {
        timeZone: timezone,
        timeZoneName: "longGeneric",
      })
        .formatToParts(referenceDate)
        .find((part) => part.type === "timeZoneName")?.value ?? timezone
    );
  } catch {
    return timezone.replaceAll("_", " ");
  }
}

const TIMEZONES = [...new Set([...getSupportedTimezones(), "UTC"])].map(
  (timezone) => ({
    timezone,
    city:
      CITY_NAMES[timezone] ?? timezone.split("/").at(-1)!.replaceAll("_", " "),
    name: zoneName(timezone),
    ...formatTimeZoneOffset(timezone, referenceDate),
  }),
);

export const EVENT_TIMEZONE_OPTIONS: Option[] = TIMEZONES.sort(
  (left, right) =>
    left.minutes - right.minutes || left.city.localeCompare(right.city),
).map(({ timezone, city, name, label }) => ({
  value: timezone,
  label: `${label.replace("GMT ", "GMT")} ${city}`,
  description: name,
  keywords: [
    timezone,
    timezone.replaceAll("_", " ").replaceAll("/", " "),
    label,
  ],
}));
