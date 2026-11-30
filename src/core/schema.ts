import { z } from 'zod'

export { COLUMNS, SCHEMA_VERSION, type DataMeta, type DataFile } from './meta'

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
    .refine(
      (s) => s === '' || INCIDENT_ID_RE.test(s),
      'must be uppercase and start with INC- (new IDs: INC-YYYY-SLUG)',
    ),
})
