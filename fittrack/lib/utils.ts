import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function round(n: number, digits = 0) {
  const f = 10 ** digits
  return Math.round(n * f) / f
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function pct(value: number, target: number) {
  if (!target || target <= 0) return 0
  return clamp(Math.round((value / target) * 100), 0, 999)
}

export function sum<T>(rows: T[], pick: (r: T) => number | null | undefined) {
  return rows.reduce((acc, r) => acc + (Number(pick(r)) || 0), 0)
}

export function formatNumber(n: number, digits = 0) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n)
}

export function formatDuration(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${sec.toString().padStart(2, '0')}s`
  return `${sec}s`
}

export function formatMinutes(mins: number | null | undefined) {
  if (mins === null || mins === undefined || Number.isNaN(mins)) return '—'
  const h = Math.floor(mins / 60)
  const m = Math.round(mins % 60)
  return `${h}h ${m.toString().padStart(2, '0')}m`
}

export function titleCase(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
