// Date helpers. Calendar dates ("YYYY-MM-DD") are computed in the user's time zone, which the
// browser reports through the `tz` cookie (see components/TimezoneSync). Default: Asia/Kolkata.
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns'

export const DEFAULT_TZ = 'Asia/Kolkata'
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export function isValidTimeZone(tz: string | undefined | null): tz is string {
  if (!tz) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** YYYY-MM-DD for an instant, in a time zone. */
export function isoDateInTz(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function hourInTz(date: Date, tz: string) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(date)) % 24
}

/** Parse a calendar date at local noon so day maths never crosses a DST/UTC boundary. */
export function parseDay(iso: string) {
  return parseISO(`${iso}T12:00:00`)
}

export function toIsoDay(d: Date) {
  return format(d, 'yyyy-MM-dd')
}

export function shiftDay(iso: string, days: number) {
  return toIsoDay(addDays(parseDay(iso), days))
}

export function dayOfWeek(iso: string) {
  return parseDay(iso).getDay()
}

/** Monday of the week containing `iso`. */
export function weekStart(iso: string) {
  return toIsoDay(startOfWeek(parseDay(iso), { weekStartsOn: 1 }))
}

export function daysBetween(a: string, b: string) {
  return differenceInCalendarDays(parseDay(b), parseDay(a))
}

export function rangeDays(fromIso: string, count: number) {
  return Array.from({ length: count }, (_, i) => shiftDay(fromIso, i))
}

export function prettyDate(iso: string, pattern = 'EEE, d MMM yyyy') {
  return format(parseDay(iso), pattern)
}

export function isIsoDay(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseDay(s).getTime())
}

export function formatTimeInTz(isoInstant: string, tz: string) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(isoInstant))
}

/** Minutes after midnight (local), wrapped so evening times are negative — good for bedtime charts. */
export function clockMinutes(isoInstant: string, tz: string, wrapEvening = false) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(isoInstant))
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  let mins = h * 60 + m
  if (wrapEvening && mins >= 12 * 60) mins -= 24 * 60
  return mins
}

export function greeting(hour: number) {
  if (hour < 5) return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
