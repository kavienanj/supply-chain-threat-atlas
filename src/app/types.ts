import type { SimulationNodeDatum } from 'd3-force'
import type { Dim, Incident } from '@/core/lite'

/** An incident hydrated for the browser: dates, search text and graph simulation fields. */
export interface Node extends Incident, SimulationNodeDatum {
  t0: Date
  t1: Date
  search: string
  /** Current radius (depends on "Size by"). */
  r: number
  /** Layout target. */
  tx?: number
  ty?: number
}

export type View = 'graph' | 'analytics' | 'incidents' | 'about'
export const VIEWS: View[] = ['graph', 'analytics', 'incidents', 'about']

export type SizeBy = 'reports' | 'reach' | 'tech' | 'flat'
export type Layout = 'clusters' | 'swim'

export interface GraphOptions {
  layout: Layout
  group: Dim
  sub: Dim | 'none'
  color: Dim
  size: SizeBy
  thread: boolean
  simL: boolean
  labels: boolean
}

export const DEFAULT_GRAPH: GraphOptions = {
  layout: 'clusters',
  group: 'actor',
  sub: 'eco',
  color: 'campaign',
  size: 'reports',
  thread: true,
  simL: false,
  labels: true,
}

export type SortKey = 'date' | 'name' | 'campaign' | 'actor' | 'entry' | 'reports'
