import { csvFormat, csvParse } from 'd3-dsv'
import { COLUMNS } from './schema'
import type { ReportRow } from './types'

export interface ParsedCsv {
  rows: ReportRow[]
  columns: string[]
  missing: string[]
}

/** Parse CSV text (BOM tolerated). Missing required columns are reported, not thrown. */
export function parseCsv(text: string): ParsedCsv {
  const parsed = csvParse(text.replace(/^﻿/, ''))
  const columns = parsed.columns
  const missing = COLUMNS.filter((c) => !columns.includes(c))
  const rows = parsed.map((r) => {
    const o = {} as Record<string, string>
    for (const c of columns) o[c] = r[c] ?? ''
    for (const c of COLUMNS) o[c] ??= ''
    return o as unknown as ReportRow
  })
  return { rows, columns, missing }
}

/** Serialise rows back to CSV, keeping required columns first and any extra columns after. */
export function formatCsv(rows: ReportRow[], columns: readonly string[] = COLUMNS): string {
  const extra = columns.filter((c) => !(COLUMNS as readonly string[]).includes(c))
  return csvFormat(rows as unknown as Record<string, string>[], [...COLUMNS, ...extra]) + '\n'
}
