import { timeFormat } from 'd3-time-format'

/** Parse an ISO date (YYYY-MM-DD) as a local date. */
export const parseDate = (iso: string) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))

/** ISO date (YYYY-MM-DD) of a local Date. */
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const fDay = timeFormat('%-d %b %Y')
const fMonth = timeFormat('%b %Y')

/** "3 Feb 2026" */
export const fmtDate = (d: Date | string) => fDay(typeof d === 'string' ? parseDate(d) : d)
export const fmtMonth = (d: Date | string) => fMonth(typeof d === 'string' ? parseDate(d) : d)
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
