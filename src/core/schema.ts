import { z } from 'zod'

/** Required CSV columns, in file order. */
export const COLUMNS = [
  'Title',
  'Date',
  'Category',
  'Source',
  'Blog_URL',
  'Ecosystems',
  'Artifact_Types',
  'Incident_Types',
  'Attack_Vectors',
  'Incident_Name',
  'Threat_Actor',
  'Impact',
  'Incident_ID',
] as const

/** Bump when the shape of the published JSON (Incident / meta) changes. */
export const SCHEMA_VERSION = 1

/** Any accepted Incident_ID: uppercase, starts with INC-. */
export const INCIDENT_ID_RE = /^INC-[A-Z0-9][A-Z0-9.]*(?:-[A-Z0-9.]+)*$/
/** Canonical form for new IDs: INC-<year of first report>-<SLUG>. */
export const CANONICAL_ID_RE = /^INC-(\d{4})-[A-Z0-9]+(?:-[A-Z0-9.]+)*$/
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const text = z.string().trim().min(1, 'is empty')

const isoDate = z
  .string()
  .regex(ISO_DATE_RE, 'must be YYYY-MM-DD')
  .refine((s) => {
    const d = new Date(s + 'T00:00:00Z')
    return !isNaN(+d) && d.toISOString().slice(0, 10) === s
  }, 'is not a real calendar date')

const httpUrl = z
  .string()
  .trim()
  .refine((s) => {
    try {
      const u = new URL(s)
      return u.protocol === 'https:' || u.protocol === 'http:'
    } catch {
      return false
    }
  }, 'must be an http(s) URL')

/** Validation for one CSV row. Incident_ID may be empty (overview / retrospective rows). */
export const ReportRowSchema = z.object({
  Title: text,
  Date: isoDate,
  Category: text,
  Source: text,
  Blog_URL: httpUrl,
  Ecosystems: text,
  Artifact_Types: text,
  Incident_Types: text,
  Attack_Vectors: text,
  Incident_Name: text,
  Threat_Actor: text,
  Impact: text,
  Incident_ID: z
    .string()
    .trim()
    .refine((s) => s === '' || INCIDENT_ID_RE.test(s), 'must be uppercase and start with INC- (new IDs: INC-YYYY-SLUG)'),
})

/** Shape of public/data/meta.json. */
export interface DataMeta {
  schemaVersion: number
  generatedAt: string
  counts: { incidents: number; reports: number; sources: number }
  dateRange: { first: string; last: string }
  /** Data files (relative to meta.json). Concatenate their `incidents` arrays. */
  files: { path: string; incidents: number }[]
  /** Raw CSV download (relative to meta.json). */
  csv: string
  /** Research teams cited, with homepages. */
  sources: { name: string; url: string }[]
}

/** Shape of each data file listed in meta.files. */
export interface DataFile {
  schemaVersion: number
  incidents: import('./types').Incident[]
  nReports: number
}
