import { GREY } from './rules'
import { DIM_KEYS, type Dim, type Incident } from './types'

/** Number of distinct categorical colours before values fall into the grey "other" slot. */
export const COLOR_SLOTS = 7
/** Index of the grey slot. */
export const GREY_SLOT = COLOR_SLOTS

export interface Categories {
  /** Every value per dimension, most common first (placeholders last; quarters chronological). */
  values: Record<Dim, string[]>
  /** Colour slot 0..6 per value, or 7 (grey) for placeholders and the long tail. */
  slots: Record<Dim, Record<string, number>>
}

const count = <T>(xs: T[]) => {
  const m = new Map<T, number>()
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1)
  return m
}
const greyFirstLast = (a: string, b: string) => Number(GREY.has(a)) - Number(GREY.has(b))

/** Category order and colour slots. Recompute whenever the incident list changes. */
export function computeCategories(list: Incident[]): Categories {
  const values = {} as Categories['values']
  const slots = {} as Categories['slots']
  for (const k of DIM_KEYS) {
    const all = [...count(list.flatMap((d) => d.v[k]))]
    if (k === 'quarter') all.sort((a, b) => a[0].localeCompare(b[0]))
    else all.sort((a, b) => greyFirstLast(a[0], b[0]) || b[1] - a[1])
    values[k] = all.map((x) => x[0])

    const primary = count(list.map((d) => d.p[k]))
    const order =
      k === 'quarter'
        ? values[k]
        : [...values[k]].sort(
            (a, b) => greyFirstLast(a, b) || (primary.get(b) || 0) - (primary.get(a) || 0),
          )
    const map: Record<string, number> = {}
    let slot = 0
    for (const v of order) {
      if (GREY.has(v) || slot > COLOR_SLOTS - 1 || !primary.get(v)) map[v] = GREY_SLOT
      else map[v] = slot++
    }
    slots[k] = map
  }
  return { values, slots }
}
