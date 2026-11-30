import { DIM_KEYS, type Dim, type Incident } from './types'

export interface FilterState {
  /** Lower-cased search text; empty for none. */
  q: string
  /** Selected values per dimension. OR within a dimension, AND across dimensions. */
  f: Partial<Record<Dim, readonly string[]>>
  /** ISO date range [from, to], inclusive; an incident matches if it overlaps. */
  range: readonly [string, string] | null
}

export const emptyFilter = (): FilterState => ({ q: '', f: {}, range: null })

/** Lower-cased text an incident is searched by. */
export function searchText(d: Incident): string {
  return (
    d.name +
    ' ' +
    d.actor +
    ' ' +
    d.vector +
    ' ' +
    d.impact +
    ' ' +
    d.artifacts +
    ' ' +
    d.id +
    ' ' +
    Object.values(d.v).flat().join(' ') +
    ' ' +
    d.reports.map((r) => r.t + ' ' + r.u).join(' ')
  ).toLowerCase()
}

export function hasFilter(s: FilterState): boolean {
  return !!s.q || !!s.range || DIM_KEYS.some((k) => (s.f[k]?.length ?? 0) > 0)
}

/** Does one incident pass the filters? `search` is the incident's precomputed searchText. */
export function matches(d: Incident, s: FilterState, search: string): boolean {
  if (s.q && !search.includes(s.q)) return false
  for (const k of DIM_KEYS) {
    const sel = s.f[k]
    if (sel?.length && !d.v[k].some((x) => sel.includes(x))) return false
  }
  if (s.range && (d.first > s.range[1] || d.last < s.range[0])) return false
  return true
}
