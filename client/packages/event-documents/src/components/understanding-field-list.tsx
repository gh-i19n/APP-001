import { cn, formatCurrency, formatNumber } from "@eventorch/ui/lib/utils";
import type { DateTimeContext } from "@eventorch/ui/lib/utils/date-time";
import {
  formatDateRange,
  formatDateTime,
} from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";

interface UnderstandingFieldListProperties {
  readonly value: Record<string, unknown>;
  /**
   * The grid layout pairs short facts while allowing semantic narrative fields
   * to keep the full reading width.
   */
  readonly layout?: "stacked" | "two-column";
}

const ISO_DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NUMERIC_PATTERN = /^-?\d+(\.\d+)?$/;
const FULL_WIDTH_FIELD_KEYS = new Set(["agendaSummary", "sessions"]);
const FULL_WIDTH_FIELD_PATTERN =
  /(Address|Assets|Description|Involvement|Notes|Requirements|Spaces|Summary)$/;

/**
 * Field keys whose auto-derived label would read wrong to a planner. The raw
 * `eventType` here is the specific event sub type (conference, gala, etc.),
 * not the constant top-level category shown in the fact strip — so it's
 * labelled "Event sub type" to avoid clashing with that.
 */
const FIELD_LABEL_OVERRIDES: Record<string, string> = {
  eventType: "Event sub type",
};

/** Turns an extracted field key into a human-readable document label. */
function fieldLabel(key: string) {
  const override = FIELD_LABEL_OVERRIDES[key];
  if (override) return override;
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
}

/** Recursively checks whether an extracted field contains meaningful content. */
export function hasValue(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  if (Array.isArray(value)) return value.some(hasValue);
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some(hasValue);
  }
  return true;
}

/** Formats raw scalar values with the application's date and number rules. */
function formatScalar(
  value: unknown,
  viewerTime: DateTimeContext | null,
): string {
  if (typeof value === "number") return formatNumber(value);
  if (typeof value === "string") {
    if (ISO_DATETIME_PATTERN.test(value))
      return formatDateTime(value, viewerTime);
    if (ISO_DATE_PATTERN.test(value)) return formatDateRange(value, value);
    if (NUMERIC_PATTERN.test(value)) {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) return formatNumber(numeric);
    }
  }
  return String(value);
}

/** Renders one already-normalized scalar without inventing presentation state. */
function ScalarValue({ value }: { readonly value: unknown }) {
  const viewerTime = useViewerDateTimeContext();
  if (typeof value === "boolean") {
    return <span>{value ? "Yes" : "No"}</span>;
  }
  return <span>{formatScalar(value, viewerTime)}</span>;
}

/**
 * Keeps narrative and collection values wide so the grid improves scanning
 * without squeezing the content that planners need to read as prose.
 */
function spansFullGridWidth(key: string, value: unknown): boolean {
  return (
    Array.isArray(value) ||
    FULL_WIDTH_FIELD_KEYS.has(key) ||
    FULL_WIDTH_FIELD_PATTERN.test(key)
  );
}

/**
 * Presents extracted values as a responsive ruled definition grid. Nested
 * records inherit the selected layout so stakeholder and requirement details
 * align consistently without introducing card containers.
 */
export function UnderstandingFieldList({
  value,
  layout = "stacked",
}: UnderstandingFieldListProperties) {
  const entries = Object.entries(value).filter(([, fieldValue]) =>
    hasValue(fieldValue),
  );
  const isOnlyObjectCollection =
    entries.length === 1 &&
    Array.isArray(entries[0]?.[1]) &&
    entries[0][1].some((item) => typeof item === "object" && item !== null);

  if (entries.length === 0) {
    return (
      <p className="text-sm text-foreground-muted">
        Not captured in the brief.
      </p>
    );
  }

  return (
    <dl
      className={
        layout === "two-column"
          ? "grid gap-x-8 gap-y-5 sm:grid-cols-2"
          : "space-y-4"
      }
    >
      {entries.map(([key, fieldValue]) => (
        <div
          className={cn(
            layout === "two-column" &&
              spansFullGridWidth(key, fieldValue) &&
              "sm:col-span-2",
          )}
          key={key}
        >
          {!isOnlyObjectCollection ? (
            <dt className="mb-1 text-xs font-medium text-foreground-muted">
              {fieldLabel(key)}
            </dt>
          ) : null}
          <dd className="m-0 text-sm leading-relaxed text-foreground">
            {key === "total" &&
            typeof fieldValue === "number" &&
            typeof value.currency === "string" ? (
              <span>{formatCurrency(fieldValue, value.currency)}</span>
            ) : Array.isArray(fieldValue) ? (
              <div className="space-y-2">
                {fieldValue.filter(hasValue).map((item, itemIndex) =>
                  typeof item === "object" && item !== null ? (
                    <div
                      className="border-l border-border pl-4"
                      key={`${key}-${itemIndex}`}
                    >
                      <UnderstandingFieldList
                        layout={layout}
                        value={item as Record<string, unknown>}
                      />
                    </div>
                  ) : (
                    <div key={`${key}-${itemIndex}`}>
                      <ScalarValue value={item} />
                    </div>
                  ),
                )}
              </div>
            ) : typeof fieldValue === "object" && fieldValue !== null ? (
              <UnderstandingFieldList
                layout={layout}
                value={fieldValue as Record<string, unknown>}
              />
            ) : (
              <ScalarValue value={fieldValue} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
