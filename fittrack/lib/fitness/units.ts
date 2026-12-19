// Everything is stored metric (kg, cm). Convert only for display and input.
import type { UnitSystem } from '@/lib/types'

export const KG_PER_LB = 0.45359237
export const CM_PER_IN = 2.54

export const kgToLb = (kg: number) => kg / KG_PER_LB
export const lbToKg = (lb: number) => lb * KG_PER_LB
export const cmToIn = (cm: number) => cm / CM_PER_IN
export const inToCm = (inches: number) => inches * CM_PER_IN

export function cmToFeetInches(cm: number) {
  const totalIn = cmToIn(cm)
  let feet = Math.floor(totalIn / 12)
  let inches = Math.round(totalIn - feet * 12)
  if (inches === 12) {
    feet += 1
    inches = 0
  }
  return { feet, inches }
}

export const feetInchesToCm = (feet: number, inches: number) => inToCm(feet * 12 + inches)

export const weightUnit = (u: UnitSystem) => (u === 'imperial' ? 'lb' : 'kg')
export const lengthUnit = (u: UnitSystem) => (u === 'imperial' ? 'in' : 'cm')

/** kg → number in the user's unit (rounded for display/input). */
export function toDisplayWeight(kg: number | null | undefined, u: UnitSystem, digits = 1) {
  if (kg === null || kg === undefined) return null
  const v = u === 'imperial' ? kgToLb(Number(kg)) : Number(kg)
  const f = 10 ** digits
  return Math.round(v * f) / f
}

/** user-unit weight → kg for storage. */
export function fromDisplayWeight(v: number, u: UnitSystem) {
  return u === 'imperial' ? lbToKg(v) : v
}

export function toDisplayLength(cm: number | null | undefined, u: UnitSystem, digits = 1) {
  if (cm === null || cm === undefined) return null
  const v = u === 'imperial' ? cmToIn(Number(cm)) : Number(cm)
  const f = 10 ** digits
  return Math.round(v * f) / f
}

export function fromDisplayLength(v: number, u: UnitSystem) {
  return u === 'imperial' ? inToCm(v) : v
}

export function formatWeight(kg: number | null | undefined, u: UnitSystem, digits = 1) {
  const v = toDisplayWeight(kg, u, digits)
  return v === null ? '—' : `${v} ${weightUnit(u)}`
}

export function formatLength(cm: number | null | undefined, u: UnitSystem, digits = 1) {
  const v = toDisplayLength(cm, u, digits)
  return v === null ? '—' : `${v} ${lengthUnit(u)}`
}

export function formatHeight(cm: number | null | undefined, u: UnitSystem) {
  if (!cm) return '—'
  if (u === 'imperial') {
    const { feet, inches } = cmToFeetInches(Number(cm))
    return `${feet}′${inches}″`
  }
  return `${Math.round(Number(cm))} cm`
}
