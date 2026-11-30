import type { Incident } from './types'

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
  incidents: Incident[]
  nReports: number
}
