/** One published vendor write-up: one row of data/incidents.csv. */
export interface ReportRow {
  Title: string
  Date: string
  Category: string
  Source: string
  Blog_URL: string
  Ecosystems: string
  Artifact_Types: string
  Incident_Types: string
  Attack_Vectors: string
  Incident_Name: string
  Threat_Actor: string
  Impact: string
  Incident_ID: string
}

/** Derived dimensions an incident can be grouped, coloured and filtered by. */
export const DIMS = {
  campaign: 'Campaign',
  actor: 'Threat actor type',
  eco: 'Ecosystem',
  entry: 'Initial access',
  target: 'Target surface',
  tech: 'Technique',
  impact: 'Impact',
  vendor: 'Reported by',
  quarter: 'Quarter',
  category: 'Report category',
} as const

export type Dim = keyof typeof DIMS
export const DIM_KEYS = Object.keys(DIMS) as Dim[]

/** A source report attached to an incident (short keys keep the JSON small). */
export interface Report {
  /** title */ t: string
  /** ISO date */ d: string
  /** vendor / source */ s: string
  /** URL */ u: string
}

/**
 * A merged incident: every CSV row sharing an Incident_ID, plus derived tags.
 * Fully JSON-serialisable, so it is computed at build time and shipped as data.
 */
export interface Incident {
  id: string
  slug: string
  /** Row without an Incident_ID (retrospective / landscape report). */
  overview: boolean
  name: string
  /** ISO date of the earliest report. */
  first: string
  /** ISO date of the latest report. */
  last: string
  actor: string
  vector: string
  types: string
  artifacts: string
  impact: string
  category: string
  /** Largest count of packages/repos/installs/... mentioned, if any. */
  reach: number | null
  reachText: string | null
  vendors: string[]
  /** Newest first. */
  reports: Report[]
  /** All values per dimension. */
  v: Record<Dim, string[]>
  /** Primary value per dimension (used for colour and grouping). */
  p: Record<Dim, string>
  /** Closest look-alikes by Jaccard similarity: [incident id, score 0..1], best first. */
  near: [string, number][]
}

export interface Dataset {
  incidents: Incident[]
  nReports: number
}
