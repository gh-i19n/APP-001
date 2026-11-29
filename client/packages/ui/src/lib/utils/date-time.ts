const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 24 * 60 * 60 * 1000

export interface DateTimeContext {
  readonly locale?: string
  readonly timeZone?: string
}

let viewerDateTimeContext: DateTimeContext | null = null

/** A date without a time or timezone, represented as YYYY-MM-DD. */
export type CalendarDate = string & { readonly __calendarDate: unique symbol }

/** An absolute timestamp with Z or an explicit UTC offset. */
export type IsoInstant = string & { readonly __isoInstant: unique symbol }

/** Resolves the browser's configured locale and timezone. Never use this as geolocation. */
export function getBrowserDateTimeContext(): DateTimeContext | null {
  if (typeof window === 'undefined') return null
  try {
    const locale = navigator.language || 'en-GB'
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return timeZone ? { locale, timeZone } : null
  } catch {
    return null
  }
}

/** Supplies the viewer context after client hydration without reading device data during SSR. */
export function setViewerDateTimeContext(context: DateTimeContext | null): void {
  viewerDateTimeContext = context
}

/** Returns a context only after the browser has resolved its configured timezone. */
export function getViewerDateTimeContext(): DateTimeContext | null {
  return viewerDateTimeContext
}

function resolveDateTimeContext(
  context?: DateTimeContext | null,
): Required<DateTimeContext> | null {
  if (context === null) return null
  const resolved = context ?? viewerDateTimeContext
  if (!resolved?.timeZone) return null
  return {
    locale: resolved.locale ?? 'en-GB',
    timeZone: resolved.timeZone,
  }
}

/** Validates an ISO calendar date without interpreting it as a timestamp. */
export function parseCalendarDate(value: string): Date | null {
  const match = CALENDAR_DATE_PATTERN.exec(value)
  if (!match) return null

  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, month - 1, day)

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return date
}

/** Converts a date-only API value to UTC midnight for timezone-neutral calendar math. */
export function calendarDateToUtcDate(value: string | null | undefined): Date | null {
  return value ? parseCalendarDate(value) : null
}

/** Converts a UTC-midnight calendar value back to its date-only API form. */
export function calendarDateFromUtcDate(value: Date | null | undefined): CalendarDate | null {
  if (!value || Number.isNaN(value.getTime())) return null
  const year = String(value.getUTCFullYear()).padStart(4, '0')
  const month = String(value.getUTCMonth() + 1).padStart(2, '0')
  const day = String(value.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}` as CalendarDate
}

/** Converts a validated date-only API string into its branded client type. */
export function asCalendarDate(value: string): CalendarDate | null {
  return parseCalendarDate(value) ? (value as CalendarDate) : null
}

/** Converts a calendar date to local midnight for date-picker/calendar widgets. */
export function calendarDateToLocalDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const parsed = parseCalendarDate(value)
  if (!parsed) return null
  const date = new Date(0)
  date.setHours(0, 0, 0, 0)
  date.setFullYear(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  return date
}

/** Serializes a picker Date using its local calendar fields, never UTC conversion. */
export function calendarDateFromLocalDate(value: Date | null | undefined): CalendarDate | null {
  if (!value || Number.isNaN(value.getTime())) return null
  const year = String(value.getFullYear()).padStart(4, '0')
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}` as CalendarDate
}

/** Gets the viewer-local calendar day containing an offset-bearing instant. */
export function calendarDateFromInstant(
  value: string | Date,
  context?: DateTimeContext | null,
): CalendarDate | null {
  const resolved = resolveDateTimeContext(context)
  if (!resolved) return null
  const instant = value instanceof Date
    ? value
    : asIsoInstant(value) ? new Date(value) : null
  if (!instant) return null
  if (Number.isNaN(instant.getTime())) return null
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: resolved.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(instant)
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? ''
    return `${part('year')}-${part('month')}-${part('day')}` as CalendarDate
  } catch {
    return null
  }
}

/** Formats a picker Date through the same locale rules as all other calendar dates. */
export function formatPickerCalendarDate(
  value: Date | null | undefined,
  context?: DateTimeContext | null,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
): string | null {
  const calendarDate = calendarDateFromLocalDate(value)
  return calendarDate
    ? formatViewerCalendarDate(calendarDate, options, context)
    : null
}

/** Accepts only timestamps that unambiguously identify an instant. */
export function asIsoInstant(value: string): IsoInstant | null {
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : (value as IsoInstant)
}

/** Formats a calendar date in the viewer locale while preserving its day. */
export function formatViewerCalendarDate(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
  context?: DateTimeContext | null,
): string | null {
  if (!value) return null
  const date = parseCalendarDate(value)
  if (!date) return null
  const resolved = context === null ? null : (context ?? viewerDateTimeContext)
  if (!resolved?.timeZone) return null
  const locale = resolved.locale ?? 'en-GB'
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date)
  } catch {
    return null
  }
}

/** Formats an absolute timestamp for an explicit viewer or event timezone. */
export function formatViewerDateTime(
  value: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
  context?: DateTimeContext | null,
): string | null {
  if (value === null || value === undefined || value === '') return null
  const resolved = resolveDateTimeContext(context)
  if (!resolved) return null
  const date = value instanceof Date
    ? value
    : asIsoInstant(value) ? new Date(value) : null
  if (!date) return null
  if (Number.isNaN(date.getTime())) return null
  try {
    return new Intl.DateTimeFormat(resolved.locale, {
      ...options,
      timeZone: resolved.timeZone,
    }).format(date)
  } catch {
    return null
  }
}

/** Formats a Date range using the viewer's locale and timezone. */
export function formatViewerDateRange(
  start: Date,
  end: Date,
  context?: DateTimeContext | null,
): string {
  const options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }
  const startLabel = formatViewerDateTime(start, options, context)
  const endLabel = formatViewerDateTime(end, options, context)
  if (!startLabel || !endLabel) return '\u2014'
  return startLabel === endLabel ? startLabel : `${startLabel} - ${endLabel}`
}

/** Formats activity timestamps as a clock time today or a date otherwise. */
export function formatConversationDateTime(
  value: string,
  now: Date = new Date(),
  context?: DateTimeContext | null,
): string | null {
  const resolved = resolveDateTimeContext(context)
  if (!resolved) return null
  const instant = asIsoInstant(value)
  if (!instant || Number.isNaN(now.getTime())) return null
  const date = new Date(instant)
  const { locale, timeZone } = resolved
  let parts: (input: Date) => Intl.DateTimeFormatPart[]
  try {
    parts = (input: Date) => new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(input)
  } catch {
    return null
  }
  let valueParts: Intl.DateTimeFormatPart[]
  let todayParts: Intl.DateTimeFormatPart[]
  try {
    valueParts = parts(date)
    todayParts = parts(now)
  } catch {
    return null
  }
  const get = (items: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) =>
    items.find((item) => item.type === type)?.value ?? ''
  const sameDay = ['year', 'month', 'day'].every(
    (type) => get(valueParts, type as Intl.DateTimeFormatPartTypes)
      === get(todayParts, type as Intl.DateTimeFormatPartTypes),
  )
  const sameYear = get(valueParts, 'year') === get(todayParts, 'year')
  const options: Intl.DateTimeFormatOptions = sameDay
    ? { timeStyle: 'short' }
    : sameYear
      ? { month: 'short', day: 'numeric' }
      : { dateStyle: 'medium' }
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date)
  } catch {
    return null
  }
}

/** Formats a timezone's current UTC offset for event-zone selection controls. */
export function formatTimeZoneOffset(
  timeZone: string,
  now: Date = new Date(),
): { minutes: number; label: string } {
  try {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(now)
    const rawOffset = parts.find((part) => part.type === 'timeZoneName')?.value
    const match = rawOffset?.match(/^GMT(?:(?<sign>[+-])(?<hours>\d{1,2}):(?<minutes>\d{2}))?$/)
    if (match?.groups) {
      const sign = match.groups.sign === '-' ? -1 : 1
      const hours = Number(match.groups.hours ?? 0)
      const minutes = Number(match.groups.minutes ?? 0)
      const totalMinutes = sign * (hours * 60 + minutes)
      const absoluteHours = String(Math.floor(Math.abs(totalMinutes) / 60)).padStart(2, '0')
      const absoluteMinutes = String(Math.abs(totalMinutes) % 60).padStart(2, '0')
      const offsetLabel = `${totalMinutes < 0 ? '-' : '+'}${absoluteHours}:${absoluteMinutes}`
      return { minutes: totalMinutes, label: `(GMT ${offsetLabel})` }
    }
  } catch {
    // Invalid or unsupported zones are shown as unavailable, never as UTC.
  }
  return { minutes: 0, label: '(offset unavailable)' }
}

/** Formats either a date-only value or an offset-bearing instant. */
export function formatViewerDate(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
  context?: DateTimeContext | null,
): string | null {
  if (!value) return null
  if (CALENDAR_DATE_PATTERN.test(value)) {
    return formatViewerCalendarDate(value, options, context)
  }
  return formatViewerDateTime(value, options, context)
}

/** Formats only an absolute, offset-bearing timestamp in the viewer's timezone. */
export function formatDateTime(
  value: string,
  context?: DateTimeContext | null,
): string {
  if (!asIsoInstant(value)) return '\u2014'
  return formatViewerDateTime(value, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }, context) ?? '\u2014'
}

/** Returns whether a date-only value is before today in the supplied zone. */
export function isCalendarDateBeforeToday(
  value: string | null | undefined,
  today: CalendarDate | string,
): boolean {
  return Boolean(value && parseCalendarDate(value) && parseCalendarDate(today) && value < today)
}

/** Compares a date-only value with the current date in the viewer timezone. */
export function isCalendarDateBeforeViewerToday(
  value: string | null | undefined,
  now: Date = new Date(),
  context?: DateTimeContext | null,
): boolean {
  if (!value || !parseCalendarDate(value)) return false
  const resolved = resolveDateTimeContext(context)
  if (!resolved) return false
  const { timeZone } = resolved
  if (Number.isNaN(now.getTime())) return false
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now)
  } catch {
    return false
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? ''
  const today = `${part('year')}-${part('month')}-${part('day')}`
  return value < today
}

/** Counts whole calendar days to a date-only value, not 24-hour periods. */
export function calendarDaysUntilViewerDate(
  value: string | null | undefined,
  now: Date = new Date(),
  context?: DateTimeContext | null,
): number | null {
  if (!value) return null
  const target = parseCalendarDate(value)
  if (!target) return null
  const resolved = resolveDateTimeContext(context)
  if (!resolved) return null
  const { timeZone } = resolved
  if (Number.isNaN(now.getTime())) return null
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now)
  } catch {
    return null
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value ?? 0)
  const todayUtc = Date.UTC(part('year'), part('month') - 1, part('day'))
  return Math.round((target.getTime() - todayUtc) / DAY_MS)
}

/** Formats a timestamp as a relative phrase or a viewer-local calendar date. */
export function formatTimestamp(
  value?: Date | string | null,
  fallback = '-',
  context?: DateTimeContext | null,
): string {
  if (!value) return fallback
  if (context === null) return fallback
  const resolved = resolveDateTimeContext(context)
  if (!resolved) return fallback
  const date = typeof value === 'string'
    ? asIsoInstant(value) ? new Date(value) : null
    : value
  if (!date) return fallback
  if (Number.isNaN(date.getTime())) return fallback
  const now = new Date()
  const days = (now.getTime() - date.getTime()) / DAY_MS
  if (days > 7) {
    return formatViewerDateTime(date, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }, context) ?? fallback
  }
  const formatter = new Intl.RelativeTimeFormat(resolved.locale, { numeric: 'auto' })
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000)
  const absoluteSeconds = Math.abs(seconds)
  if (absoluteSeconds < 60) return formatter.format(seconds, 'second')
  const minutes = Math.round(seconds / 60)
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour')
  return formatter.format(Math.round(hours / 24), 'day')
}

/** Formats a range of ISO calendar dates without converting them to instants. */
export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  context?: DateTimeContext | null,
): string {
  if (!start && !end) return '\u2014'
  const fmt = (value: string) =>
    formatViewerCalendarDate(value, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }, context) ?? '\u2014'
  if (start && end && start !== end) return `${fmt(start)} - ${fmt(end)}`
  return fmt(start ?? end ?? '')
}

/** Calculates date-only day distance using calendar arithmetic. */
export function calculateDaysBetween(startDate: string, endDate: string): number | null {
  const start = parseCalendarDate(startDate)
  const end = parseCalendarDate(endDate)
  if (!start || !end) return null
  return Math.round((end.getTime() - start.getTime()) / DAY_MS)
}

/** Returns today's calendar date in an explicit timezone. */
export function calendarDateInTimeZone(
  now: Date,
  timeZone: string,
): CalendarDate | null {
  if (Number.isNaN(now.getTime()) || !timeZone.trim()) return null
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now)
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? ''
    return `${part('year')}-${part('month')}-${part('day')}` as CalendarDate
  } catch {
    return null
  }
}

/** Returns the viewer's calendar date only after the browser timezone is known. */
export function viewerTodayCalendarDate(
  now: Date = new Date(),
  context?: DateTimeContext | null,
): CalendarDate | null {
  const resolved = resolveDateTimeContext(context)
  return resolved ? calendarDateInTimeZone(now, resolved.timeZone) : null
}

/** Counts viewer-local calendar days until an absolute instant. */
export function calendarDaysUntilViewerInstant(
  value: string | Date | null | undefined,
  now: Date = new Date(),
  context?: DateTimeContext | null,
): number | null {
  if (value === null || value === undefined || Number.isNaN(now.getTime())) return null
  const targetDate = calendarDateFromInstant(value, context)
  const today = viewerTodayCalendarDate(now, context)
  return targetDate && today ? calculateDaysBetween(today, targetDate) : null
}

/** Compares an absolute timestamp with the current instant through the shared date/time boundary. */
export function isTimestampBeforeNow(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!value || Number.isNaN(now.getTime())) return false
  const timestamp = value instanceof Date
    ? value
    : asIsoInstant(value) ? new Date(value) : null
  if (!timestamp) return false
  return !Number.isNaN(timestamp.getTime()) && timestamp.getTime() < now.getTime()
}
