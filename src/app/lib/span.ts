import { timeMonth } from 'd3-time'
import { parseDate } from './format'

/** How much history the monthly charts show. Filters and counts are unaffected. */
export type Span = 'recent' | 'all'
export const RECENT_MONTHS = 24

/**
 * First and last month shown by the monthly charts. "recent" ends at the latest incident and
 * goes back RECENT_MONTHS, widened to include an active time filter so the brush stays visible.
 */
export function chartWindow(
  nodes: readonly { t0: Date }[],
  span: Span,
  range: [string, string] | null,
): [Date, Date] | null {
  if (!nodes.length) return null
  let lo = Infinity
  let hi = -Infinity
  for (const d of nodes) {
    lo = Math.min(lo, +d.t0)
    hi = Math.max(hi, +d.t0)
  }
  const last = timeMonth.floor(new Date(hi))
  let first = timeMonth.floor(new Date(lo))
  if (span === 'recent') {
    let start = timeMonth.offset(last, -(RECENT_MONTHS - 1))
    if (range) start = new Date(Math.min(+start, +timeMonth.floor(parseDate(range[0]))))
    if (start > first) first = start
  }
  return [first, last]
}
