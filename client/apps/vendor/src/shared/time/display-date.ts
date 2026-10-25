import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";

export function displayDate(value: string | null) {
  if (!value) return "No deadline set";
  return (
    formatViewerCalendarDate(value.slice(0, 10), {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) ?? value
  );
}
