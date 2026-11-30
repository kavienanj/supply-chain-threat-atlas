import { CANONICAL_ID_RE, COLUMNS, ReportRowSchema } from './schema'
import type { ReportRow } from './types'

export interface Issue {
  level: 'error' | 'warning'
  /** 1-based line in the CSV file (header is line 1), or 0 for file-level issues. */
  line: number
  field?: string
  message: string
}

export interface ValidateOptions {
  /** Known Source names; others produce a warning. Omit to skip the check. */
  knownSources?: readonly string[]
}

/** Normalise a URL for duplicate detection (scheme, www., trailing slash, query order ignored). */
export function normUrl(u: string): string {
  try {
    const x = new URL(u.trim())
    const host = x.hostname.toLowerCase().replace(/^www\./, '')
    return host + x.pathname.replace(/\/+$/, '').toLowerCase()
  } catch {
    return u.trim().toLowerCase()
  }
}

/**
 * Validate CSV rows. Errors block publishing (CI fails); warnings are printed for review.
 */
export function validateRows(
  rows: ReportRow[],
  columns: readonly string[],
  opts: ValidateOptions = {},
): Issue[] {
  const issues: Issue[] = []
  const missing = COLUMNS.filter((c) => !columns.includes(c))
  if (missing.length)
    issues.push({ level: 'error', line: 0, message: `missing columns: ${missing.join(', ')}` })

  const seenUrl = new Map<string, number>()
  const names = new Map<string, Set<string>>()
  const known = opts.knownSources ? new Set(opts.knownSources) : null

  rows.forEach((r, i) => {
    const line = i + 2
    const res = ReportRowSchema.safeParse(r)
    if (!res.success)
      for (const e of res.error.issues)
        issues.push({ level: 'error', line, field: String(e.path[0]), message: e.message })

    const u = normUrl(r.Blog_URL || '')
    if (r.Blog_URL) {
      const prev = seenUrl.get(u)
      if (prev) issues.push({ level: 'error', line, field: 'Blog_URL', message: `duplicate of line ${prev}` })
      else seenUrl.set(u, line)
    }

    const id = r.Incident_ID?.trim()
    const m = id && CANONICAL_ID_RE.exec(id)
    // The ID year is when the incident began; it may predate the report, but not follow it.
    if (m && /^\d{4}-/.test(r.Date) && +m[1] > +r.Date.slice(0, 4))
      issues.push({
        level: 'warning',
        line,
        field: 'Incident_ID',
        message: `ID year ${m[1]} is after the report Date ${r.Date}`,
      })
    if (id) {
      if (!names.has(id)) names.set(id, new Set())
      names.get(id)!.add(r.Incident_Name.trim())
    }

    if (known && r.Source && !known.has(r.Source))
      issues.push({
        level: 'warning',
        line,
        field: 'Source',
        message: `"${r.Source}" is not in data/sources.json`,
      })

    if (i > 0 && r.Date > rows[i - 1].Date)
      issues.push({ level: 'warning', line, field: 'Date', message: 'rows should be sorted newest first' })
  })

  for (const [id, ns] of names)
    if (ns.size > 1)
      issues.push({
        level: 'warning',
        line: 0,
        field: 'Incident_Name',
        message: `${id} has ${ns.size} different names: ${[...ns].map((n) => JSON.stringify(n)).join(' / ')}`,
      })

  return issues
}
