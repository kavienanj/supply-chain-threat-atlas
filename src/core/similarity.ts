import type { Incident } from './types'

/** The tag set used for look-alike similarity: techniques, impacts, ecosystems and initial access. */
export const tagSet = (d: Pick<Incident, 'v'>) =>
  new Set([
    ...d.v.tech.map((x) => 't' + x),
    ...d.v.impact.map((x) => 'i' + x),
    ...d.v.eco.map((x) => 'e' + x),
    ...d.v.entry.map((x) => 'n' + x),
  ])

/**
 * For every incident, its `k` closest others by Jaccard similarity of tag sets.
 * O(n²): run at build time, not in the browser. Ties keep input order.
 */
export function nearest(list: Incident[], k = 6): [string, number][][] {
  const tags = list.map(tagSet)
  return list.map((_, i) => {
    const a = tags[i]
    const scored: [number, number][] = []
    for (let j = 0; j < list.length; j++) {
      if (j === i) continue
      const b = tags[j]
      let s = 0
      for (const t of a) if (b.has(t)) s++
      const u = a.size + b.size - s
      scored.push([j, u ? s / u : 0])
    }
    scored.sort((x, y) => y[1] - x[1])
    return scored.slice(0, k).map(([j, s]) => [list[j].id, s] as [string, number])
  })
}
